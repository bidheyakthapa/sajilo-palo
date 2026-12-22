import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as save } from '@/app/api/consult/save/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { POST as didNotCome } from '@/app/api/station/did-not-come/route';
import { POST as start } from '@/app/api/station/start/route';
import { minutesBefore } from '@/db/seed/dates';
import {
  countSaved,
  press,
  readCodes,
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
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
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

test('the screen shows the patient, why they came, how long, and the line', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 40, { ticket: { number: 9 } });
  await waiting('Suman Magar', 30, { ticket: { number: 12, kind: 'follow_up' } });
  await waiting('Mohan Rai', 20, { ticket: { number: 14 } });
  await press(callNext, cookie);
  moveClockTo(2.1);
  const called = await readDoctor(cookie);
  assert.deepEqual([called.roomName, called.doctorName], ['Room 2', 'Dr. Sharma']);
  const { code, name, age, visitType, hasStarted, minutes, isSlowToCome } = called.current;
  assert.deepEqual(
    [code, name, age, visitType, hasStarted, minutes, isSlowToCome],
    ['M9', 'Hari Shrestha', 45, 'New patient', false, 2, true],
  );
  assert.deepEqual(
    called.line.map((person) => [person.code, person.visitType]),
    [
      ['M12', 'Follow-up'],
      ['M14', 'Senior citizen'],
    ],
  );

  await press(start, cookie, { stopId: called.current.stopId });
  moveClockTo(8.2);
  const { current } = await readDoctor(cookie);
  assert.deepEqual([current.hasStarted, current.minutes, current.isSlowToCome], [true, 6, false]);
});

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

test('two doctors who call at the same moment never get the same patient', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  for (let round = 0; round < 10; round += 1) {
    await sendEveryoneHome();
    const people = [await waiting('Sita Rai', 10)];
    if (round % 2 === 1) people.push(await waiting('Hari Shrestha', 5));
    const answers = await Promise.all([press(callNext, sharma), press(callNext, thapa)]);

    const hasCalled = answers.map(({ body }) => body.hasCalled);
    assert.equal(hasCalled.filter(Boolean).length, people.length);
    const stops = [];
    for (const { ticketId } of people) stops.push(await readLastStop(ticketId));
    assert.ok(stops.every(({ status }) => status === 'called'));
    assert.equal(new Set(stops.map(({ station }) => station)).size, people.length);
  }
});

test('two doctors who save at the same moment call two different patients', async () => {
  const [sharma, thapa] = [await staffCookie(SHARMA), await staffCookie(THAPA)];
  await waiting('Hari Shrestha', 40);
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa', ...ago(39) });
  const stops = [await startNext(sharma), await startNext(thapa)];
  const next = [await waiting('Sita Rai', 10), await waiting('Laxmi KC', 9)];
  const answers = await Promise.all([saveVisit(sharma, stops[0]), saveVisit(thapa, stops[1])]);
  assert.deepEqual(
    answers.map(({ status }) => status),
    [200, 200],
  );
  const stations = [];
  for (const { ticketId } of next) stations.push((await readLastStop(ticketId)).station);
  assert.deepEqual(stations.sort(), ['Dr. Sharma', 'Dr. Thapa']);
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
  await waiting('Gita Basnet', 20, { ticket: { number: 4 } });
  await saveVisit(cookie, await startNext(cookie), { tests: ['Blood culture', 'Urine'] });
  const [person] = (await readDoctor(cookie)).waitingForReport;
  assert.deepEqual(
    [person.code, person.name, person.testCount, person.readyCount],
    ['M4', 'Gita Basnet', 2, 0],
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
    followUpAt: null,
    sendToId: null,
  });
  assert.equal(noTime.status, 400);
  assert.deepEqual(noTime.body.error.fields, { 'medicines.0': 'Choose morning, day or night.' });
  assert.equal((await readDoctor(cookie)).current.hasStarted, true);
});

test('a patient who does not come is highlighted, moved back, and the next one is called', async () => {
  const cookie = await staffCookie(SHARMA);
  await waiting('Hari Shrestha', 40, { ticket: { number: 91 } });
  await waiting('Gita Basnet', 30, { ticket: { number: 92 } });
  await waiting('Laxmi KC', 20, { ticket: { number: 93 } });
  await waiting('Sita Rai', 10, { ticket: { number: 94 } });
  await press(callNext, cookie);
  const { stopId } = (await readDoctor(cookie)).current;
  await press(didNotCome, cookie, { stopId });
  assert.equal((await readDoctor(cookie)).current.code, 'M92');
  assert.deepEqual(await readCodes(cookie), ['M93', 'M91', 'M94']);
});
