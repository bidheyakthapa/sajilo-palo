import { ApiError } from '@/lib/api/ApiError';
import { firstName } from '@/lib/firstName';
import { planNextSteps } from '@/lib/nextSteps';
import { insertFollowUp } from '@/lib/repositories/appointments';
import { findMedicines, findTests } from '@/lib/repositories/catalog';
import {
  insertConsultation,
  insertLabOrders,
  insertPrescription,
} from '@/lib/repositories/consultations';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { finishStop } from '@/lib/repositories/stopChanges';
import { expectFreeTime } from '@/lib/services/booking/freeTimes';
import { sendPatientOn } from '@/lib/services/doctor/sendPatientOn';
import { findTransfer } from '@/lib/services/doctor/transfer';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNextUnlessAway } from '@/lib/services/queue/callNext';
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
      visit.sendToId === null
        ? null
        : await findTransfer(db, station, stop, visit.sendToId, time);
    const plan = planNextSteps({ tests, hasMedicine: visit.medicines.length > 0, sendTo });

    await saveNotes(db, station, stop, visit);
    expectChange(await finishStop(db, stop.id, time));
    const goTo = await sendPatientOn(db, { stop, plan, sendTo }, time);
    await callNextUnlessAway(db, station, time);
    return { stopId: stop.id, firstName: firstName(stop.patientName), goTo };
  };
  return atStation(user, work, (db) => findOtherDepartments(db, visit));
}

/** The lines where the patient may go next must be locked too. */
async function findOtherDepartments(db, { sendToId }) {
  const [payment] = await findDepartmentsByKind(db, 'payment');
  return sendToId === null ? [payment.id] : [payment.id, sendToId];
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

async function saveNotes(db, station, stop, visit) {
  const { privateNotes, patientSummary, testIds, medicines, followUpAt } = visit;
  if (followUpAt !== null) await expectFreeTime(db, station, followUpAt);

  const consultationId = await insertConsultation(db, {
    stopId: stop.id,
    privateNotes,
    patientSummary,
    followUpDate: followUpAt === null ? null : dateInNepal(new Date(followUpAt)),
  });
  await insertLabOrders(db, consultationId, testIds);
  for (const medicine of medicines) await insertPrescription(db, consultationId, medicine);

  if (followUpAt === null) return;
  await insertFollowUp(db, {
    patientId: stop.patientId,
    stationId: station.id,
    startsAt: followUpAt,
    fromConsultationId: consultationId,
  });
}
