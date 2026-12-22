import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { insertAccess } from '@/lib/repositories/accessLog';
import { findHistory } from '@/lib/repositories/consultations';
import { isPatientOfDoctor } from '@/lib/repositories/doctorPatients';
import { now } from '@/lib/time/clock';

/**
 * Everything that doctors wrote about a patient, newest first, with the private notes.
 * It also writes down who opened it and when. A doctor can open it only for someone who is in
 * their line, or whom they have seen.
 */
export function openHistory({ staffId, stationId }, patientId) {
  return withTransaction(async (db) => {
    if (!(await isPatientOfDoctor(db, patientId, stationId))) {
      throw new ApiError(404, 'not_found', 'We could not find this patient in your line.');
    }
    await insertAccess(db, { staffId, patientId, action: 'history', time: now().getTime() });
    return findHistory(db, patientId);
  });
}
