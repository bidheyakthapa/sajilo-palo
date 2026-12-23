import assert from 'node:assert/strict';
import { POST as save } from '@/app/api/consult/save/route';
import { POST as undo } from '@/app/api/consult/undo/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readScreen } from '@/app/api/station/doctor/route';
import { POST as start } from '@/app/api/station/start/route';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo } from '@/tests/integration/signIn';

export const KARKI = '1001';
export const SHARMA = '1002';
export const THAPA = '1003';

/**
 * Starts a test at 10:41 with nobody in the hospital and every doctor at work. The clock stands
 * still, so that a slow computer cannot change what "10 seconds later" means.
 */
export async function startFresh() {
  process.env.DEMO_CLOCK_SPEED = '0';
  moveClockTo(0);
  await sendEveryoneHome();
  await query(`UPDATE stations SET status = 'open', status_until = NULL WHERE name LIKE 'Dr.%'`);
  // The clock goes back for each test, so the visits of the last one must not look newer.
  await query(`UPDATE stops SET finished_at = finished_at - interval '1 hour'`);
}

export const press = (route, cookie, body = {}) => callRoute(route, { cookie, body });
export const readDoctor = async (cookie) => (await callRoute(readScreen, { cookie })).body;
export const undoVisit = (cookie, stopId) => press(undo, cookie, { stopId });

/** Calls the next patient, starts the visit, and returns the stop's id. */
export async function startNext(cookie) {
  await press(callNext, cookie);
  const { stopId } = (await readDoctor(cookie)).current;
  assert.equal((await press(start, cookie, { stopId })).status, 200);
  return stopId;
}

/** Saves a visit. Whatever is not given stays empty. Tests and medicines are names. */
export async function saveVisit(cookie, stopId, { tests = [], medicines = [], ...rest } = {}) {
  const testIds = [];
  for (const name of tests) testIds.push(await idOf('tests', name));
  const doses = [];
  for (const name of medicines) {
    const medicineId = await idOf('medicines', name);
    doses.push({ medicineId, morning: true, day: false, night: true, days: 5 });
  }
  const visit = {
    patientSummary: '',
    privateNotes: '',
    comeBack: rest.followUpAt ? 'date' : 'none',
    followUpAt: null,
    sendToId: null,
    ...rest,
  };
  return press(save, cookie, { ...visit, stopId, testIds, medicines: doses });
}

/** What the last doctor's visit of a ticket left behind, counted. */
export async function countSaved(ticketId) {
  const [counts] = await query(
    `SELECT
       (SELECT count(*) FROM stops JOIN consultations ON stop_id = stops.id
        WHERE ticket_id = $1)::integer AS consultations,
       (SELECT count(*) FROM stops JOIN consultations ON stop_id = stops.id
        JOIN lab_orders ON consultation_id = consultations.id
        WHERE ticket_id = $1)::integer AS tests,
       (SELECT count(*) FROM stops JOIN consultations ON stop_id = stops.id
        JOIN prescriptions ON consultation_id = consultations.id
        WHERE ticket_id = $1)::integer AS medicines,
       (SELECT count(*) FROM payments WHERE ticket_id = $1 AND status = 'due')::integer AS due,
       (SELECT count(*) FROM stops WHERE ticket_id = $1)::integer AS stops,
       (SELECT count(*) FROM appointments JOIN tickets USING (patient_id)
        WHERE tickets.id = $1 AND appointments.kind = 'follow_up')::integer AS "followUps"`,
    [ticketId],
  );
  return counts;
}

/** The people that a doctor's screen lists, as numbers in order. */
export async function readCodes(cookie) {
  return (await readDoctor(cookie)).line.map(({ code }) => code);
}
