import { ApiError } from '@/lib/api/ApiError';
import { firstName } from '@/lib/firstName';
import { planNextSteps } from '@/lib/nextSteps';
import { findReturnVisit, replaceReturnVisit } from '@/lib/repositories/appointments';
import { findMedicines, findTests } from '@/lib/repositories/catalog';
import {
  insertConsultation,
  insertLabOrders,
  insertPrescription,
} from '@/lib/repositories/consultations';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';
import { finishStop } from '@/lib/repositories/stopChanges';
import { bookFollowUp } from '@/lib/services/booking/bookFollowUp';
import { sendPatientOn } from '@/lib/services/doctor/sendPatientOn';
import { findTransfer } from '@/lib/services/doctor/transfer';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext } from '@/lib/services/queue/callNext';
import { expectChange } from '@/lib/services/queue/expectChange';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Saves what the doctor wrote, sends the patient to their next place, and calls the next
 * patient. All of it is saved together, or none of it. `visit` is described by visitSchema.
 */
export function saveVisit(user, visit) {
  const work = async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, visit.stopId);
    if (stop.status !== 'serving') throw new ApiError(409, 'start_first', 'Press Start first.');

    const tests = await findChosenTests(db, visit);
    const sendTo =
      visit.sendToId === null ? null : await findTransfer(db, station, stop, visit.sendToId, time);
    const plan = planNextSteps({ tests, hasMedicine: visit.medicines.length > 0, sendTo });

    await saveNotes(db, stop, visit, time);
    expectChange(await finishStop(db, stop.id, time));
    const goTo = await sendPatientOn(db, { stop, plan, sendTo }, time);
    await callNext(db, station, time);
    return { stopId: stop.id, firstName: firstName(stop.patientName), goTo };
  };
  return atStation(user, work, (db) => findOtherDepartments(db, visit));
}

/** The lines where the patient may go next must be locked too. */
async function findOtherDepartments(db, { sendToId }) {
  const [payment] = await findDepartmentsByKind(db, 'payment');
  // An unknown department cannot be locked. findTransfer refuses it later, in plain words.
  const sendTo = sendToId === null ? null : await findDepartment(db, sendToId);
  return sendTo ? [payment.id, sendTo.id] : [payment.id];
}

async function findChosenTests(db, { testIds, medicines }) {
  const tests = (await findTests(db)).filter(({ id }) => testIds.includes(id));
  const knownMedicines = (await findMedicines(db)).map(({ id }) => id);
  const knowsAll =
    tests.length === testIds.length &&
    medicines.every(({ medicineId }) => knownMedicines.includes(medicineId));
  if (knowsAll) return tests;
  throw new ApiError(400, 'not_in_list', 'Choose tests and medicine from the list.');
}

async function saveNotes(db, stop, visit, time) {
  const { privateNotes, patientSummary, testIds, medicines, followUpAt } = visit;
  const consultationId = await insertConsultation(db, {
    stopId: stop.id,
    privateNotes,
    patientSummary,
    followUpDate: followUpAt === null ? null : dateInNepal(new Date(followUpAt)),
  });
  await insertLabOrders(db, consultationId, testIds);
  for (const medicine of medicines) await insertPrescription(db, consultationId, medicine);
  await saveReturnVisit(db, { stop, followUpAt, consultationId }, time);
}

/** A patient who is back with a report may have a return visit already. They never get two. */
async function saveReturnVisit(db, { stop, followUpAt, consultationId }, time) {
  const booked = await findReturnVisit(db, stop);
  const isSame = booked && followUpAt && booked.startsAt.getTime() === Date.parse(followUpAt);
  if (isSame) return;
  if (booked) await replaceReturnVisit(db, booked.id, consultationId);
  if (followUpAt === null) return;

  const { patientId, stationId } = stop;
  const visit = { patientId, stationId, startsAt: followUpAt, fromConsultationId: consultationId };
  await bookFollowUp(db, visit, time);
}
