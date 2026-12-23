import { ApiError } from '@/lib/api/ApiError';
import { addLateHeadStart, takeBackHeadStart } from '@/lib/algorithms/sortTime';
import { withTransaction } from '@/lib/db/transaction';
import { lockPatient } from '@/lib/repositories/patients';
import { hasPriority, insertPriority, removePriorities } from '@/lib/repositories/priorities';
import { changeHeadStart } from '@/lib/repositories/stopChanges';
import { expectChange } from '@/lib/services/queue/expectChange';
import { lockOpenStops } from '@/lib/services/queue/lockOpenStops';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { SENIOR_AGE } from '@/lib/services/reception/describeVisit';
import { ageOf } from '@/lib/time/age';
import { now, todayInNepal } from '@/lib/time/clock';

/** Reception has seen a card. If the patient is waiting in a line, they move up in it. */
export async function markCardSeen({ staffId }, patientId) {
  await withTransaction(async (db) => {
    const { patient, waitingStops } = await lockPatientAndLines(db, patientId);
    if (await hasPriority(db, patientId, todayInNepal())) return;
    await saveCard(db, { patientId, birthYear: patient.birthYear, staffId });

    const rules = await readQueueRules(db);
    for (const { id, sortTime, hasHeadStart } of waitingStops) {
      const newSortTime = addLateHeadStart(sortTime.getTime(), hasHeadStart, rules);
      expectChange(await changeHeadStart(db, id, { sortTime: newSortTime, hasHeadStart: true }));
    }
  });
}

/** The card was marked by mistake. The patient goes back to their normal place. */
export async function takeCardBack(patientId) {
  await withTransaction(async (db) => {
    const { waitingStops } = await lockPatientAndLines(db, patientId);
    await removePriorities(db, patientId, now().getTime());

    const rules = await readQueueRules(db);
    for (const stop of waitingStops) {
      const { id, sortTime, hasHeadStart, isLabReturn, isTransfer, startsAgain } = stop;
      // Someone back from the lab or sent by a doctor has a head start without the card.
      const hasOwnHeadStart = (isLabReturn || isTransfer) && !startsAgain;
      if (!hasHeadStart || hasOwnHeadStart) continue;
      const newSortTime = takeBackHeadStart(sortTime.getTime(), rules);
      expectChange(await changeHeadStart(db, id, { sortTime: newSortTime, hasHeadStart: false }));
    }
  });
}

/** Saves the card itself. From the age of 60 on it is a senior card. */
export function saveCard(db, { patientId, birthYear, staffId }) {
  const kind = ageOf(birthYear) >= SENIOR_AGE ? 'senior' : 'disability';
  return insertPriority(db, { patientId, kind, staffId });
}

async function lockPatientAndLines(db, patientId) {
  const patient = await lockPatient(db, patientId);
  if (!patient) throw new ApiError(404, 'not_found', 'We could not find this patient.');
  const stops = await lockOpenStops(db, patientId);
  return { patient, waitingStops: stops.filter(({ status }) => status === 'waiting') };
}
