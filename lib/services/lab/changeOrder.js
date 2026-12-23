import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { insertAccess } from '@/lib/repositories/accessLog';
import { findLabOrder } from '@/lib/repositories/labOrders';
import { findOpenStop } from '@/lib/repositories/stopDetails';
import { findTicket } from '@/lib/repositories/tickets';
import { findNextDepartments, sendOn } from '@/lib/services/lab/sendOn';
import { now } from '@/lib/time/clock';

/**
 * Changes one lab order and sends its patient on, if they are in the hospital and in no line.
 * `action` is the text for the access log. `change` receives the transaction and the time, and
 * throws an error when it is not possible. Returns the words for the lab, or null.
 */
export function changeOrder(user, orderId, action, change) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const { ticketId, patientId } = await findOrder(db, orderId);
    // The two last reports of one patient may arrive together. With the lock, the second one
    // sees that the first is here. Without it, both would think that one is still missing.
    await lockDepartments(db, await findNextDepartments(db, ticketId));

    await change(db, time);
    await insertAccess(db, { staffId: user.staffId, patientId, action, time });
    return (await isActiveInNoLine(db, ticketId)) ? sendOn(db, ticketId, time) : null;
  });
}

export async function findOrder(db, orderId) {
  const order = await findLabOrder(db, orderId);
  if (!order) throw new ApiError(404, 'not_found', 'We could not find this report.');
  return order;
}

async function isActiveInNoLine(db, ticketId) {
  const { status } = await findTicket(db, ticketId);
  return status === 'active' && (await findOpenStop(db, ticketId)) === null;
}
