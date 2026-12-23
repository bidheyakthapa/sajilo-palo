import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as addLeave } from '@/app/api/admin/doctors/[id]/leave/route';
import { GET as readToday } from '@/app/api/admin/today/route';
import { GET as prepare, POST as takeNumberRoute } from '@/app/api/check-in/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as checkInRoute } from '@/app/api/reception/check-in/route';
import { GET as listVisits } from '@/app/api/reception/visits/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { timeInNepal } from '@/db/seed/dates';
import { callRoute } from '@/tests/integration/callRoute';
import { book, idOf, putInLine, query, readLastStop, scannedCookie, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import { agree, saveDoctor, readDoctor } from '@/tests/integration/admin/adminHelpers';

// Nobody is sent to a doctor who has gone home. On this Tuesday, Dr. Karki works until 5:00,
// Dr. Thapa until 4:00 and Dr. Sharma until 2:00. Dr. Lama is the only eye doctor, until 2:00.
setUpTestDatabase('late');
const HARI = '9800000002';
let schedules;

beforeEach(async () => {
  comeAt('10:41');
  await forgetVisits();
  await query('DELETE FROM leaves');
  await query(`UPDATE stations SET status = 'open' WHERE name LIKE 'Dr.%'`);
  schedules ??= await query('SELECT station_id, weekday, ends_at FROM schedules');
  for (const { station_id: id, weekday, ends_at: endsAt } of schedules) {
    await query('UPDATE schedules SET ends_at = $3 WHERE station_id = $1 AND weekday = $2', [id, weekday, endsAt]);
  }
});

/** The payments too, because a fee that is paid covers the next visit. */
async function forgetVisits() {
  await sendEveryoneHome();
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
}

function comeAt(clock) {
  const start = timeInNepal('2026-12-22', '10:41');
  moveClockTo((timeInNepal('2026-12-22', clock) - start) / 60_000);
}

/** Lets a doctor go home earlier today, as the admin's form does. */
async function endEarlier(doctor, endsAt) {
  const cookie = await staffCookie('9001');
  const { days } = await readDoctor(cookie, doctor);
  const shorter = days.map((day) => (day.weekday === 2 ? { ...day, endsAt } : day));
  return agree((more) => saveDoctor(cookie, doctor, { days: shorter, ...more }));
}

/** Leave that begins now. Returns what the admin was asked. */
async function giveLeaveToday(doctor) {
  const params = { id: String(await idOf('stations', doctor)) };
  const body = { fromDate: '2026-12-22', toDate: '2026-12-22' };
  const cookie = await staffCookie('9001');
  return agree((more) => callRoute(addLeave, { cookie, params, body: { ...body, ...more } }));
}

const bookHari = (doctor, clock, kind) =>
  book({ patient: 'Hari Shrestha', doctor, startsAt: timeInNepal('2026-12-22', clock), kind });

async function visitOfHari(department, more) {
  const ids = [await idOf('patients', 'Hari Shrestha'), await idOf('departments', department)];
  return { patientId: ids[0], departmentId: ids[1], ...more };
}

async function checkInOnPhone(department, more) {
  const body = await visitOfHari(department, more);
  return callRoute(takeNumberRoute, { cookie: await scannedCookie(HARI), body });
}

async function checkInAtReception(department, more) {
  const body = await visitOfHari(department, { hasCard: false, ...more });
  return callRoute(checkInRoute, { cookie: await staffCookie('2001'), body });
}

async function readHariOnPhone() {
  const { people } = (await callRoute(prepare, { cookie: await scannedCookie(HARI) })).body;
  return people.find(({ name }) => name === 'Hari Shrestha');
}

/** Both ways to check in refuse, with this message, and nothing is saved or asked to pay. */
async function assertRefused(department, message, more) {
  const count = async () => (await query('SELECT count(*) FROM payments'))[0].count;
  const before = await count();
  for (const checkIn of [checkInOnPhone, checkInAtReception]) {
    const { status, body } = await checkIn(department, more);
    assert.deepEqual([status, body.error?.message], [409, message]);
  }
  assert.equal(await count(), before);
}

const EYE_AWAY = 'The Eye doctors are away at that time. Please pick another day.';

for (const clock of ['13:30', '12:30']) {
  test(`a booking at ${clock} is refused when the only doctor now ends at 12:30`, async () => {
    await bookHari('Dr. Lama', clock);
    assert.match((await endEarlier('Dr. Lama', '12:30')).question, /^1 booked visit loses its time/);
    comeAt(clock === '13:30' ? '13:26' : '12:20');
    await assertRefused('Eye', EYE_AWAY);

    const hari = await readHariOnPhone();
    assert.deepEqual([hari.isDoctorAway, hari.hasOtherDoctor], [true, false]);
    const { visits } = (await callRoute(listVisits, { cookie: await staffCookie('2001') })).body;
    assert.equal(visits[0].note, 'Eye, booked. No doctor is here at that time');
  });
}

test('someone who is booked but comes after the only doctor has gone is refused', async () => {
  await bookHari('Dr. Lama', '13:30');
  comeAt('14:05');
  await assertRefused('Eye', EYE_AWAY);
});

test('a doctor who still has patients after the end of the day takes the late patient', async () => {
  await bookHari('Dr. Lama', '13:30');
  comeAt('14:05');
  await putInLine({ patient: 'Gita Basnet', department: 'Eye', at: 'Dr. Lama' });
  assert.equal((await checkInOnPhone('Eye')).status, 200);
});

test('a booking goes to a doctor who is still here, however busy they are', async () => {
  await query(`UPDATE departments SET ticket_fee = 0 WHERE name = 'Medicine'`);
  await bookHari('Dr. Karki', '15:45');
  await endEarlier('Dr. Karki', '12:30');
  comeAt('15:41');
  for (const patient of ['Gita Basnet', 'Ram Thapa', 'Maya Tamang']) {
    await putInLine({ patient, at: 'Dr. Thapa', canMove: false });
  }
  const { body } = await checkInOnPhone('Medicine');
  await query(`UPDATE departments SET ticket_fee = 500 WHERE name = 'Medicine'`);
  assert.equal(body.goTo, 'Room 3, Dr. Thapa');
});

test('a follow-up who comes after the own doctor has gone must choose', async () => {
  await bookHari('Dr. Sharma', '12:00', 'follow_up');
  await endEarlier('Dr. Sharma', '12:30');
  comeAt('12:45');
  await assertRefused('Medicine', 'Dr. Sharma is away today. Choose another doctor or another day.');
  const hari = await readHariOnPhone();
  assert.deepEqual([hari.isDoctorAway, hari.hasOtherDoctor], [true, true]);

  const { status, body } = await checkInOnPhone('Medicine', { acceptsOtherDoctor: true });
  assert.equal(status, 200);
  assert.notEqual((await readLastStop(body.ticketId)).station, 'Dr. Sharma');
});

test('the same when the doctor left for today before the patient came', async () => {
  await bookHari('Dr. Sharma', '12:00', 'follow_up');
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
  comeAt('11:50');
  await assertRefused('Medicine', 'Dr. Sharma is away today. Choose another doctor or another day.');
});

test('"another doctor" does not help when nobody else is here', async () => {
  await bookHari('Dr. Lama', '12:00', 'follow_up');
  await endEarlier('Dr. Lama', '12:30');
  comeAt('12:45');
  await assertRefused('Eye', EYE_AWAY, { acceptsOtherDoctor: true });
});

/** Hari pays at Window 1. Returns where the clerk is told to send this patient. */
async function pay(stopId) {
  const clerk = await staffCookie('3001');
  await query(`UPDATE stops SET station_id = $2 WHERE id = $1`, [stopId, await idOf('stations', 'Window 1')]);
  await callRoute(callNext, { cookie: clerk, body: {} });
  return (await callRoute(settle, { cookie: clerk, body: { stopId, status: 'paid' } })).body.goTo;
}

test('a follow-up who comes late joins the line of a doctor who still has patients', async () => {
  await bookHari('Dr. Sharma', '12:00', 'follow_up');
  await endEarlier('Dr. Sharma', '12:30');
  comeAt('12:45');
  for (const patient of ['Gita Basnet', 'Ram Thapa', 'Maya Tamang']) {
    await putInLine({ patient, at: 'Dr. Sharma' });
  }
  const { body } = await checkInOnPhone('Medicine');
  assert.equal(await pay((await readLastStop(body.ticketId)).id), 'Room 2, Dr. Sharma');
});

test('a follow-up after the usual end of the day must choose too', async () => {
  await bookHari('Dr. Sharma', '13:50', 'follow_up');
  comeAt('14:05');
  await assertRefused('Medicine', 'Dr. Sharma is away today. Choose another doctor or another day.');
  const { body } = await checkInOnPhone('Medicine', { acceptsOtherDoctor: true });
  const goTo = await pay((await readLastStop(body.ticketId)).id);
  assert.doesNotMatch(goTo, /Sharma/, 'the choice still counts after paying');
});

test('a booking just inside the late limit goes to a doctor who is still here', async () => {
  await bookHari('Dr. Karki', '12:25');
  await endEarlier('Dr. Karki', '12:30');
  comeAt('12:33');
  const { body } = await checkInOnPhone('Medicine');
  assert.doesNotMatch(await pay((await readLastStop(body.ticketId)).id), /Karki/);
});

test('when the doctor goes home while the patient pays: a booking moves, a follow-up is asked', async () => {
  for (const [doctor, kind, expected] of [
    ['Dr. Karki', 'booking', /Thapa|Sharma/],
    ['Dr. Thapa', 'follow_up', /^reception$/],
  ]) {
    comeAt('10:41');
    await forgetVisits();
    await bookHari(doctor, '12:25', kind);
    await endEarlier(doctor, '12:30');
    comeAt('12:27');
    const { body } = await checkInOnPhone('Medicine');
    comeAt('12:32');
    assert.match(await pay((await readLastStop(body.ticketId)).id), expected);
  }
});

test('a walk-in who pays late gets a doctor who is still here', async () => {
  await endEarlier('Dr. Karki', '12:30');
  comeAt('15:51');
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  const { ticketId, stopId } = await putInLine({ patient: 'Hari Shrestha', at: 'Window 1', fee: 'due' });
  const clerk = await staffCookie('3001');
  await callRoute(callNext, { cookie: clerk, body: {} });
  const { body } = await callRoute(settle, { cookie: clerk, body: { stopId, status: 'paid' } });
  assert.equal(body.goTo, 'Room 3, Dr. Thapa');
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Thapa');
});

test('when everyone else has gone home, the admin reads so, and the line waits for the next doctor', async () => {
  comeAt('16:30');
  const names = ['Hari Shrestha', 'Gita Basnet', 'Ram Thapa'];
  const visits = [];
  for (const patient of names) visits.push(await putInLine({ patient, at: 'Dr. Karki', canMove: true }));

  const { question } = await giveLeaveToday('Dr. Karki');
  const others = 'No other doctor is at work, so they are asked to come on another day.';
  assert.match(question, new RegExp(`^3 patients are in the line of Dr. Karki now\\. ${others}`));
  for (const { ticketId } of visits) {
    const stop = await readLastStop(ticketId);
    assert.deepEqual([stop.station, stop.status, stop.can_move], [null, 'waiting', true]);
  }
  const { problems } = (await callRoute(readToday, { cookie: await staffCookie('9001') })).body;
  assert.equal(problems[0].title, 'No Medicine doctor is at work.');

  const thapa = await staffCookie('1003');
  assert.deepEqual((await callRoute(callNext, { cookie: thapa, body: {} })).body, { hasCalled: true });
  const first = await readLastStop(visits[0].ticketId);
  assert.deepEqual([first.station, first.status], ['Dr. Thapa', 'called']);
});

test('a line that moves late in the day goes to a doctor who is still here', async () => {
  comeAt('15:51');
  await putInLine({ patient: 'Gita Basnet', at: 'Dr. Thapa' });
  const { ticketId } = await putInLine({ patient: 'Hari Shrestha', at: 'Dr. Karki', canMove: true });
  await giveLeaveToday('Dr. Karki');
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Thapa');
});

test('nobody gets a number when the only doctor has gone home, not even at reception', async () => {
  comeAt('14:30');
  const reason = 'No eye doctor is here any more today.';
  const phone = await checkInOnPhone('Eye');
  assert.deepEqual([phone.status, phone.body.error.message], [409, `${reason} You can book a time.`]);
  const desk = await checkInAtReception('Eye');
  const message = `${reason} The patient can book a time on a phone.`;
  assert.deepEqual([desk.status, desk.body.error.message], [409, message]);
  assert.equal((await query('SELECT 1 FROM payments')).length, 0);
});

test('reception may add someone late while a doctor is still here', async () => {
  comeAt('13:55');
  assert.equal((await checkInOnPhone('Eye')).body.error.code, 'walk_ins_stopped');
  assert.equal((await checkInAtReception('Eye')).status, 200);
});
