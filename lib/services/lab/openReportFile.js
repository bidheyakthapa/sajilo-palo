import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { readReportFile } from '@/lib/files/reportFiles';
import { insertAccess } from '@/lib/repositories/accessLog';
import { findLabOrder } from '@/lib/repositories/labOrders';
import { wasInLineOf } from '@/lib/repositories/stopDetails';
import { now } from '@/lib/time/clock';

/**
 * Sends the file of a report to the patient's own account, or to a doctor who has or had the
 * patient in their line. Anyone else hears that there is no such report.
 */
export async function openReportFile(user, orderId) {
  const db = getPool();
  const order = await findLabOrder(db, orderId);
  if (!order?.file || !(await mayOpen(db, user, order))) throw notFound();

  const file = await readReportFile(order.file);
  if (!file) throw notFound();
  if (user.role === 'doctor') {
    const { staffId } = user;
    const time = now().getTime();
    await insertAccess(db, { staffId, patientId: order.patientId, action: 'report', time });
  }
  return new Response(file.bytes, {
    headers: {
      'Content-Type': file.type,
      'Content-Disposition': `inline; filename="report-${order.id}.${file.ending}"`,
      'X-Content-Type-Options': 'nosniff', // the browser must not guess another type
      'Cache-Control': 'private, no-store', // the next person at this phone must not find it
    },
  });
}

function mayOpen(db, user, { accountId, patientId }) {
  if (user.role === 'patient') return accountId === user.accountId;
  return wasInLineOf(db, { stationId: user.stationId, patientId });
}

function notFound() {
  return new ApiError(404, 'not_found', 'We could not find this report.');
}
