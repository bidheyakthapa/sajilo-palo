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
import { lockPatient } from '@/lib/repositories/patients';
import { findVisitWithLateReport } from '@/lib/repositories/returnVisits';
import { finishStop } from '@/lib/repositories/stopChanges';
import { findStopById } from '@/lib/repositories/stopDetails';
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
    await refuseSavedVisit(db, station, visit.stopId);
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
  return atStation(user, work, (db) => lockPatientAndFindDepartments(db, visit));
}

/** A doctor presses Save again when the answer got lost. The screen may show someone else by now. */
async function refuseSavedVisit(db, station, stopId) {
  const stop = await findStopById(db, stopId);
  if (stop?.stationId !== station.id || stop.status !== 'done') return;
  const message = `The visit of ${firstName(stop.patientName)} was saved already.`;
  throw new ApiError(409, 'saved_already', message);
}

/**
 * The lines where the patient may go next must be locked too. The patient comes before them,
 * because a return visit must not clash with their visits in other departments.
 */
async function lockPatientAndFindDepartments(db, { stopId, sendToId }) {
  const stop = await findStopById(db, stopId);
  if (stop) await lockPatient(db, stop.patientId);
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
  const booked = await findReturnVisit(db, stop);
  const isKept = booked && followUpAt && booked.startsAt.getTime() === Date.parse(followUpAt);
  const consultationId = await insertConsultation(db, {
    stopId: stop.id,
    privateNotes,
    patientSummary,
    // Only the visit that books it has the date. That is how undo knows what to take back.
    followUpDate: followUpAt === null || isKept ? null : dateInNepal(new Date(followUpAt)),
  });
  await insertLabOrders(db, consultationId, testIds);
  for (const medicine of medicines) await insertPrescription(db, consultationId, medicine);

  // A patient may have a return visit already. They never get two.
  if (booked && !isKept) await replaceReturnVisit(db, booked.id, consultationId);
  if (followUpAt !== null && !isKept)
    await bookReturn(db, { stop, followUpAt, consultationId }, time);
}

async function bookReturn(db, { stop, followUpAt, consultationId }, time) {
  const { patientId, patientName, stationId, departmentId } = stop;
  const lateReportId = await findVisitWithLateReport(db, { patientId, departmentId });
  const patient = { id: patientId, name: patientName };
  const fromConsultationId = lateReportId ?? consultationId;
  const visit = { patient, stationId, departmentId, startsAt: followUpAt, fromConsultationId };
  await bookFollowUp(db, visit, time);
}
