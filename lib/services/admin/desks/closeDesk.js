import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { closeDeskOf, findDesks } from '@/lib/repositories/desks';
import { findStation } from '@/lib/repositories/stations';
import { returnCalledPatient } from '@/lib/repositories/stopChanges';
import { askFirst, countOf } from '@/lib/services/admin/askFirst';
import { moveLineAway } from '@/lib/services/queue/moveLine';
import { now } from '@/lib/time/clock';

/** Closes a desk for an admin. Whoever sits there can choose a desk again later. */
export function closeDesk({ id, agreedTo }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const { departmentId } = await findDesk(db, id);
    await lockDepartments(db, [departmentId]);
    const desk = await findDesk(db, id);
    if (desk.staffId === null) {
      throw new ApiError(409, 'already_closed', `${desk.name} is already closed.`);
    }

    const asked = askFirst(await describeClosing(db, desk, time), agreedTo);
    if (asked) return asked;
    await closeDeskOfStaff(db, desk, time);
    return { question: null };
  });
}

/** The desk where someone sits, or undefined. The lines of its department are then locked. */
export async function lockDeskOfStaff(db, { id, role }) {
  const departments = await findDepartmentsByKind(db, role);
  await lockDepartments(db, departments.map((department) => department.id));
  return (await findDesks(db, role)).find(({ staffId }) => staffId === id);
}

/** What closing a desk means for the people in its line. Nothing when nobody is there. */
export async function describeClosing(db, { id, name, departmentId }, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  const { waiting, currentPatient } = stations.find((station) => station.id === id);
  const count = waiting.length + (currentPatient ? 1 : 0);
  if (count === 0) return [];

  const hasOtherDesk = stations.some((station) => station.id !== id && station.isOpen);
  const next = hasOtherDesk
    ? 'They move to another open desk.'
    : 'No other desk is open, so they wait until one opens.';
  const sentences = [`${countOf(count, 'patient')} ${count === 1 ? 'is' : 'are'} at ${name}. ${next}`];
  if (currentPatient && count > 1) sentences.push('This includes the patient who is called there now.');
  return sentences;
}

/** Closes the desk and moves its line. The patient who is called there keeps their place. */
export async function closeDeskOfStaff(db, { id, staffId, departmentId }, time) {
  await returnCalledPatient(db, id);
  await closeDeskOf(db, staffId);
  await moveLineAway(db, { id, departmentId }, time);
}

/** A desk, but never the station of a doctor. */
async function findDesk(db, id) {
  const station = await findStation(db, id);
  if (station && station.kind !== 'clinic') return station;
  throw new ApiError(404, 'no_such_desk', 'We could not find this desk.');
}
