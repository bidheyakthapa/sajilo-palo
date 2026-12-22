import { lockDepartments } from '@/lib/db/lockDepartments';
import { findOpenStopsOfPatient } from '@/lib/repositories/stopDetails';
import { expectChange } from '@/lib/services/queue/expectChange';

/**
 * Locks every line where a patient waits now, and returns their stops there.
 * To know what to lock we must look first, so it looks again after the lock.
 */
export async function lockOpenStops(db, patientId) {
  const departmentIds = (await findOpenStopsOfPatient(db, patientId)).map(idOfDepartment);
  if (departmentIds.length === 0) return [];

  await lockDepartments(db, departmentIds);
  const stops = await findOpenStopsOfPatient(db, patientId);
  expectChange(stops.every((stop) => departmentIds.includes(stop.departmentId)));
  return stops;
}

function idOfDepartment({ departmentId }) {
  return departmentId;
}
