import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as prepare } from '@/app/api/check-in/route';
import { GET as listClinics } from '@/app/api/clinics/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { POST as cancel } from '@/app/api/ticket/[id]/cancel/route';
import { callRoute } from '@/tests/integration/callRoute';
import {
  idOf,
  putInLine,
  query,
  readLastStop,
  readTicketStatus,
  scannedCookie,
  sendEveryoneHome,
  takeNumber,
} from '@/tests/integration/hospital';
import { moveClockTo, patientCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('check_in');
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
});

const SITA = '9800000001';
const HARI = '9800000002';

test('a walk-in gets the next number and goes to the window with the least work', async () => {
  await putInLine({ patient: 'Hari Shrestha', at: 'Window 1', fee: 'due', minutes: 3 });
  const [{ last }] = await query(
    'SELECT max(number) AS last FROM tickets WHERE department_id = 1 AND visit_date = $1',
    ['2026-12-22'],
  );

  const { status, body } = await takeNumber(await scannedCookie(SITA), 'Sita Rai', 'Medicine');
  assert.equal(status, 200);
  assert.equal(body.code, `M${last + 1}`);
  assert.deepEqual([body.mustPay, body.goTo, body.lateNote], [true, 'Window 2', null]);

  const stop = await readLastStop(body.ticketId);
  assert.deepEqual([stop.station, stop.status, stop.can_move], ['Window 2', 'waiting', true]);
  const fees = await query('SELECT reason, status, amount FROM payments WHERE ticket_id = $1', [
    body.ticketId,
  ]);
  assert.deepEqual(fees, [{ reason: 'ticket', status: 'due', amount: 500 }]);
});

test('without a scan there is no number', async () => {
  const cookie = await patientCookie(SITA);
  assert.equal((await callRoute(prepare, { cookie })).body.hasScanned, false);
  const { status, body } = await takeNumber(cookie, 'Sita Rai', 'Medicine');
  assert.equal(status, 403);
  assert.equal(body.error.message, 'Scan the code at reception first.');
});

test('a scan is remembered for 15 minutes', async () => {
  const cookie = await scannedCookie(SITA);
  moveClockTo(14);
  assert.equal((await callRoute(prepare, { cookie })).body.hasScanned, true);
  moveClockTo(16);
  assert.equal((await callRoute(prepare, { cookie })).body.hasScanned, false);
});

test('the family is listed with ages, and with a booking of today', async () => {
  const { body } = await callRoute(prepare, { cookie: await patientCookie('9800000007') });
  const [anita] = body.people;
  assert.deepEqual([anita.name, anita.age, anita.relation], ['Anita Gurung', 29, 'self']);
  assert.equal(anita.bookedDepartmentName, 'Medicine');
  const family = (await callRoute(prepare, { cookie: await patientCookie(SITA) })).body.people;
  assert.deepEqual(
    family.map(({ name }) => name),
    ['Sita Rai', 'Aarav Rai', 'Mohan Rai'],
  );
});

test('a second number in the same department is refused, but another department is fine', async () => {
  const cookie = await scannedCookie(SITA);
  const { body } = await takeNumber(cookie, 'Sita Rai', 'Medicine');
  const second = await takeNumber(cookie, 'Sita Rai', 'Medicine');
  assert.equal(second.status, 409);
  assert.equal(second.body.error.message, `Sita already has number ${body.code} in Medicine.`);
  assert.equal((await takeNumber(cookie, 'Sita Rai', 'Dental')).status, 200);
  assert.equal((await takeNumber(cookie, 'Aarav Rai', 'Medicine')).status, 200);
});

test('someone who was sent to a department by another doctor gets no second number there', async () => {
  const { ticketId } = await putInLine({
    patient: 'Sita Rai',
    department: 'Dental',
    at: 'Dr. Joshi',
  });
  await query(`UPDATE stops SET department_id = $2, station_id = NULL WHERE ticket_id = $1`, [
    ticketId,
    await idOf('departments', 'Medicine'),
  ]);
  const { body } = await takeNumber(await scannedCookie(SITA), 'Sita Rai', 'Medicine');
  assert.equal(body.error.code, 'already_has_number');
});

test('nobody can check in, read or cancel for another family', async () => {
  const hari = await scannedCookie(HARI);
  assert.equal((await takeNumber(hari, 'Sita Rai', 'Medicine')).status, 404);

  const { body } = await takeNumber(await scannedCookie(SITA), 'Sita Rai', 'Medicine');
  const params = { id: String(body.ticketId) };
  assert.equal((await callRoute(readTicket, { cookie: hari, params })).status, 404);
  assert.equal((await callRoute(cancel, { cookie: hari, params, body: {} })).status, 404);
  assert.equal(await readTicketStatus(body.ticketId), 'active');
});

test('the payment page shows the window, the fee and the wait', async () => {
  const cookie = await scannedCookie(SITA);
  for (const patient of ['Hari Shrestha', 'Gita Basnet']) {
    await putInLine({ patient, at: 'Window 1', fee: 'due', minutes: 3 });
    await putInLine({ patient, department: 'Dental', at: 'Window 2', fee: 'due', minutes: 4 });
  }
  const { ticketId } = (await takeNumber(cookie, 'Sita Rai', 'Medicine')).body;
  const { body } = await callRoute(readTicket, { cookie, params: { id: String(ticketId) } });
  assert.equal(body.place.name, 'Window 1');
  assert.deepEqual([body.place.payment.amount, body.place.payment.waitMinutes], [500, 6]);
  assert.match(body.place.payment.freeUntil, /^2026-12-29/);
});

test('a patient can cancel while waiting, but not once they are called', async () => {
  const cookie = await scannedCookie(SITA);
  const first = (await takeNumber(cookie, 'Sita Rai', 'Medicine')).body.ticketId;
  assert.equal((await callRoute(cancel, { cookie, params: { id: first }, body: {} })).status, 200);
  assert.deepEqual(
    [await readTicketStatus(first), (await readLastStop(first)).status],
    ['cancelled', 'cancelled'],
  );

  const second = (await takeNumber(cookie, 'Sita Rai', 'Medicine')).body.ticketId;
  await query(`UPDATE stops SET status = 'called', called_at = now() WHERE ticket_id = $1`, [
    second,
  ]);
  const { status, body } = await callRoute(cancel, { cookie, params: { id: second }, body: {} });
  assert.deepEqual([status, body.error.code], [409, 'too_late']);
});

test('near closing time walk-ins are stopped, and the list says so too', async () => {
  const cookie = await scannedCookie(SITA);
  const minutesUntil = (hour, minute) => (hour - 10) * 60 + minute - 41;
  await query(`UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Karki', 'Dr. Sharma')`);
  try {
    moveClockTo(minutesUntil(15, 20)); // Dr. Thapa goes home at 16:00
    const lateCookie = await scannedCookie(SITA);
    for (const patient of ['Hari Shrestha', 'Gita Basnet', 'Laxmi KC', 'Rojina Maharjan']) {
      await putInLine({ patient, at: 'Dr. Thapa', minutes: 10 });
    }
    const message = 'Medicine cannot take more walk-ins today. You can book a time.';
    const { status, body } = await takeNumber(lateCookie, 'Sita Rai', 'Medicine');
    assert.deepEqual([status, body.error.message], [409, message]);

    const clinics = (await callRoute(listClinics, { cookie })).body;
    assert.deepEqual([clinics[0].waitMinutes, clinics[0].problem], [null, message]);
  } finally {
    await query(`UPDATE stations SET status = 'open' WHERE name IN ('Dr. Karki', 'Dr. Sharma')`);
  }
});

test('on a day with no doctor there is no number', async () => {
  const cookie = await scannedCookie(SITA);
  await query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Lama'`);
  const { status, body } = await takeNumber(cookie, 'Sita Rai', 'Eye');
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Lama'`);
  assert.deepEqual([status, body.error.message], [409, 'No eye doctor is here today.']);
});

test('when no window is open, the patient waits for the next one that opens', async () => {
  await query(`UPDATE stations SET status = 'closed' WHERE name LIKE 'Window%'`);
  const { body } = await takeNumber(await scannedCookie(SITA), 'Sita Rai', 'Medicine');
  await query(`UPDATE stations SET status = 'open' WHERE name IN ('Window 1', 'Window 2')`);
  assert.equal(body.goTo, 'the payment windows');
  const stop = await readLastStop(body.ticketId);
  assert.deepEqual([stop.station, stop.can_move], [null, true]);
});

test('bad input sent straight to the route is refused', async () => {
  const cookie = await scannedCookie(SITA);
  const { POST } = await import('@/app/api/check-in/route');
  for (const patientId of ['x', 0, 99999999999, undefined]) {
    const { status, body } = await callRoute(POST, {
      cookie,
      body: { patientId, departmentId: 1 },
    });
    assert.deepEqual([status, body.error.message], [400, 'Choose who the visit is for.']);
  }
  const sitaId = await idOf('patients', 'Sita Rai');
  const payment = await idOf('departments', 'Payment');
  const wrong = await callRoute(POST, {
    cookie,
    body: { patientId: sitaId, departmentId: payment },
  });
  assert.equal(wrong.status, 404);
});
