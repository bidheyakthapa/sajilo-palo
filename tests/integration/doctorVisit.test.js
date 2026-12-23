import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as save } from '@/app/api/consult/save/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as start } from '@/app/api/station/start/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  countSaved,
  press,
  readDoctor,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
} from '@/tests/integration/doctor';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  sendEveryoneHome,
} from '@/tests/integration/hospital';
import { patientCookie, staffCookie } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('doctor_visit');
beforeEach(startFresh);

const ago = (minutes) => ({ joinedAt: minutesBefore(NOW, minutes) });
const waiting = (patient, minutes, rest) =>
  putInLine({ patient, at: 'Dr. Sharma', ...ago(minutes), ...rest });
const readPayments = (ticketId) =>
  query(`SELECT reason FROM payments WHERE ticket_id = $1 AND status = 'due' ORDER BY id`, [
    ticketId,
  ]);

test('each choice leads to its own next place', async () => {
  const cookie = await staffCookie(SHARMA);
  const cases = [
    [{}, 'home', [], 'done'],
    [{ medicines: ['ORS'] }, 'payment', ['pharmacy'], 'active'],
    [{ tests: ['Blood count'] }, 'payment', ['lab'], 'active'],
    [{ tests: ['Blood count'], medicines: ['ORS'] }, 'payment', ['lab'], 'active'],
    [{ tests: ['Blood culture'], medicines: ['ORS'] }, 'payment', ['lab', 'pharmacy'], 'active'],
    [{ tests: ['Blood count', 'Blood culture'] }, 'payment', ['lab'], 'active'],
  ];
  for (const [choices, next, due, ticketStatus] of cases) {
    await sendEveryoneHome();
    const { ticketId } = await waiting('Hari Shrestha', 5);
    const { status, body } = await saveVisit(cookie, await startNext(cookie), choices);
    assert.equal(status, 200);
    assert.equal(body.goTo === 'home', next === 'home');
    assert.deepEqual(
      (await readPayments(ticketId)).map(({ reason }) => reason),
      due,
    );
    assert.equal(await readTicketStatus(ticketId), ticketStatus);
    const { tests = [], medicines = [] } = choices;
    const saved = await countSaved(ticketId);
    assert.deepEqual([saved.tests, saved.medicines], [tests.length, medicines.length]);
    if (next === 'payment') assert.equal((await readLastStop(ticketId)).department, 'Payment');
  }
});

test('saving calls the next patient in the same step', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  const next = await waiting('Gita Basnet', 10);
  await saveVisit(cookie, await startNext(cookie));
  assert.equal((await readLastStop(next.ticketId)).status, 'called');
  assert.equal((await readDoctor(cookie)).current.name, 'Gita Basnet');
});

test('saving twice at the same moment saves once, and never for the next patient', async () => {
  const cookie = await staffCookie(SHARMA);
  const hari = await waiting('Hari Shrestha', 20);
  const gita = await waiting('Gita Basnet', 10);
  const stopId = await startNext(cookie);
  const answers = await Promise.all(
    [1, 2, 3].map(() => saveVisit(cookie, stopId, { tests: ['Urine'] })),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409, 409]);
  const { consultations, tests, due } = await countSaved(hari.ticketId);
  assert.deepEqual([consultations, tests, due], [1, 1, 1]);
  assert.equal((await countSaved(gita.ticketId)).consultations, 0);
  assert.equal((await readLastStop(gita.ticketId)).status, 'called');
});

test('medicine that waited for a report is chosen again when the patient is back', async () => {
  const cookie = await staffCookie(SHARMA);
  const { ticketId } = await waiting('Hari Shrestha', 20);
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId, { tests: ['Blood count'], medicines: ['ORS'] });
  await query(`UPDATE stops SET status = 'done' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
  await query(`UPDATE lab_orders SET status = 'reported', result = 'Normal'`);
  await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, can_move,
       predicted_minutes) SELECT ticket_id, department_id, station_id, joined_at, sort_time, false, 6
     FROM stops WHERE id = $1`,
    [stopId],
  );
  await press(callNext, cookie);
  const { current } = await readDoctor(cookie);
  assert.equal(current.visitType, 'Back with a report');
  assert.deepEqual(
    current.reports.map(({ name, result }) => [name, result]),
    [['Blood count', 'Normal']],
  );
  assert.deepEqual(current.keptMedicines, [
    {
      medicineId: await idOf('medicines', 'ORS'),
      morning: true,
      day: false,
      night: true,
      days: 5,
    },
  ]);
});

test('someone with an unfinished test is listed as waiting for a report', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Gita Basnet', 20, { ticket: { number: 96 } });
  await saveVisit(cookie, await startNext(cookie), { tests: ['Blood culture', 'Urine'] });
  const [person] = (await readDoctor(cookie)).waitingForReport;
  assert.deepEqual(
    [person.code, person.name, person.testCount, person.readyCount],
    ['M96', 'Gita Basnet', 2, 0],
  );
});

test('the wrong moment, the wrong person and bad input are refused in plain words', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 20);
  await press(callNext, cookie);
  const { stopId } = (await readDoctor(cookie)).current;
  const early = await saveVisit(cookie, stopId);
  assert.deepEqual([early.status, early.body.error.message], [409, 'Press Start first.']);
  assert.equal((await saveVisit(await staffCookie(THAPA), stopId)).status, 409);
  assert.equal((await saveVisit(await patientCookie('9800000002'), stopId)).status, 403);
  assert.equal((await saveVisit(await staffCookie('3001'), stopId)).status, 403);

  await press(start, cookie, { stopId });
  const noTime = await press(save, cookie, {
    stopId,
    patientSummary: '',
    privateNotes: '',
    testIds: [],
    medicines: [{ medicineId: 1, morning: false, day: false, night: false, days: 3 }],
    comeBack: 'none',
    followUpAt: null,
    sendToId: null,
  });
  assert.equal(noTime.status, 400);
  assert.deepEqual(noTime.body.error.fields, { 'medicines.0': 'Choose morning, day or night.' });
  assert.equal((await readDoctor(cookie)).current.hasStarted, true);
});

test('pressing Save again after a lost answer says that it was saved', async () => {
  const cookie = await staffCookie(SHARMA);
  await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Sharma', joinedAt: minutesBefore(NOW, 20) });
  const stopId = await startNext(cookie);
  await saveVisit(cookie, stopId);
  const { status, body } = await saveVisit(cookie, stopId);
  assert.deepEqual(
    [status, body.error.code, body.error.message],
    [409, 'saved_already', 'The visit of Hari was saved already.'],
  );
});
