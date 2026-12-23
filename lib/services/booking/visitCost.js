import { findPromise } from '@/lib/repositories/patientAppointments';
import { findFees, keepFeeFor, moveKeptFee } from '@/lib/repositories/payments';
import { findFeeFor, isFreeOn } from '@/lib/services/booking/visitFee';

/**
 * What decides the price of a visit in a department, in the shape that visitFee.js takes.
 * `appointmentId` is null for a walk-in, and for a department that they were sent to.
 */
export async function readVisitCost(db, { patientId, departmentId, appointmentId = null }) {
  const promise = await findPromise(db, appointmentId);
  return {
    kind: promise?.kind ?? 'walk_in',
    staysFree: promise?.staysFree ?? false,
    fees: await findFees(db, { patientId, departmentId }),
  };
}

/** Whether a patient has nothing to pay for a visit today. */
export async function isAlreadyFree(db, { today, ...visit }) {
  return isFreeOn(today, await readVisitCost(db, visit));
}

/**
 * A visit that was free on `date` takes place on another day, because the doctor was away. Then
 * the fee behind it waits for that one visit, or it would pay for two. A fee that was used before
 * goes on covering follow-ups. `fromId` is the old appointment and `toId` the new one, which can
 * be the same.
 */
export async function keepFee(db, visit, { date, fromId, toId }) {
  if (visit.staysFree) return moveKeptFee(db, { fromId, toId });
  const fee = findFeeFor(date, visit);
  if (fee && fee.seenOn === null) await keepFeeFor(db, { feeId: fee.id, appointmentId: toId });
}
