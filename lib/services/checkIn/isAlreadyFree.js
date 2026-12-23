import { hasFreePromise } from '@/lib/repositories/patientAppointments';
import { hasPaidFee } from '@/lib/repositories/payments';

/**
 * Whether a patient has nothing to pay in a clinic today: their appointment has the promise to
 * stay free, or an earlier fee covers it. `appointment` is { id, kind }, or null for a walk-in.
 */
export async function isAlreadyFree(db, { patientId, departmentId, appointment, today }) {
  if (appointment && (await hasFreePromise(db, appointment.id))) return true;
  const isFollowUp = appointment?.kind === 'follow_up';
  return hasPaidFee(db, { patientId, departmentId, today, isFollowUp });
}
