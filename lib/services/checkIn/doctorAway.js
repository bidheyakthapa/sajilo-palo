import { isWorking } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';

/**
 * Says whether someone has a follow-up with a doctor who is not at work today. A person must
 * then choose another doctor or another day. A booking is for any doctor, so it is never away.
 */
export async function isOwnDoctorAway(db, { kind, doctorId, departmentId }, time) {
  if (kind !== 'follow_up') return false;
  const { stations } = await readDepartmentLine(db, departmentId, time);
  return !isWorking(stations.find(({ id }) => id === doctorId));
}
