import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as settle } from '@/app/api/payment/route';
import { POST as give } from '@/app/api/pharmacy/route';
import { addFinishedVisit } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { now } from '@/lib/time/clock';
import { callRoute } from '@/tests/integration/callRoute';
import {
  addAfterDoctor,
  addMedicine,
  attachReport,
  callToDesk,
  LAB,
  PHARMACY,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { query, readLastStop, readTicketStatus, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('pharmacy');
let pharmacy;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  pharmacy = await staffCookie(PHARMACY);
});

const ROJINA = { patient: 'Rojina Maharjan', medicines: ['Ibuprofen 400 mg', 'Mouthwash'] };
const SLOW = { tests: ['Blood culture'], at: 'Lab 1' };

function giveTo({ stopId, work }, isTicked = () => true) {
  const medicines = work.medicines.map(({ id }, index) => ({ id, isTicked: isTicked(index) }));
  return callRoute(give, { cookie: pharmacy, body: { stopId, medicines } });
}

test('the pharmacy sees the medicine and when to take it, and nothing about the tests', async () => {
  await addAfterDoctor({ ...ROJINA, tests: ['Blood culture'], at: 'Pharmacy 1' });
  const current = await callToDesk(pharmacy);
  assert.deepEqual([current.work.short, current.work.then], ['2 medicines', 'From Medicine, paid']);
  const [{ name, amount, when }] = current.work.medicines;
  assert.deepEqual(
    [name, amount, when],
    ['Ibuprofen 400 mg', '6 tablets', 'Morning and night, after food, for 3 days'],
  );
  assert.doesNotMatch(JSON.stringify(current), /culture|viral/i);
});

test('every medicine must be ticked, and then the visit is done and the next one is called', async () => {
  const { ticketId } = await addAfterDoctor({ ...ROJINA, at: 'Pharmacy 1' });
  const next = await addAfterDoctor({ ...ROJINA, patient: 'Hari Shrestha', at: 'Pharmacy 1' });
  const current = await callToDesk(pharmacy);

  const refused = await giveTo(current, (index) => index === 0);
  assert.deepEqual(
    [refused.status, refused.body.error.message],
    [400, 'Tick each medicine you have given.'],
  );
  const missingOne = { ...current, work: { medicines: current.work.medicines.slice(1) } };
  assert.equal((await giveTo(missingOne)).status, 409);
  assert.equal(await readTicketStatus(ticketId), 'active');

  assert.equal((await giveTo(current)).status, 200);
  assert.equal(await readTicketStatus(ticketId), 'done');
  assert.equal((await readLastStop(next.ticketId)).status, 'called');
});

test('Given sent twice counts once, and never for the next patient', async () => {
  await addAfterDoctor({ ...ROJINA, at: 'Pharmacy 1' });
  const next = await addAfterDoctor({ ...ROJINA, patient: 'Hari Shrestha', at: 'Pharmacy 1' });
  const current = await callToDesk(pharmacy);
  const answers = await Promise.all([giveTo(current), giveTo(current)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(await readTicketStatus(next.ticketId), 'active');
});

test('with a slow test, the medicine comes before going home', async () => {
  const { ticketId } = await addAfterDoctor({ ...ROJINA, ...SLOW });
  const sampled = await sampleNext(await staffCookie(LAB), ['2026-12-27']);
  assert.match(sampled.body.message, /^Send M\d+ to Pharmacy 1\.$/);

  await giveTo(await callToDesk(pharmacy));
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('medicine that was kept is paid for first when the lab says the report takes days', async () => {
  const { ticketId } = await addAfterDoctor({ ...ROJINA, ...SLOW, tests: ['Urine'], isKept: true });
  const sampled = await sampleNext(await staffCookie(LAB), ['2026-12-23']);
  assert.match(sampled.body.message, /to Window \d\.$/);

  const { station } = await readLastStop(ticketId);
  const clerk = await staffCookie(station === 'Window 1' ? '3001' : '3002');
  const { stopId, work } = await callToDesk(clerk);
  assert.equal(work.collectFor, 'Medicine');
  await callRoute(settle, { cookie: clerk, body: { stopId, status: 'paid' } });

  await giveTo(await callToDesk(pharmacy));
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('kept medicine waits for the doctor when the report comes today', async () => {
  const { ticketId, orderIds } = await addAfterDoctor({
    ...ROJINA,
    ...SLOW,
    tests: ['Urine'],
    isKept: true,
  });
  const lab = await staffCookie(LAB);
  await sampleNext(lab, [TODAY]);
  await attachReport(lab, { orderId: orderIds[0], result: 'Normal' });
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Sharma');
});

test('a report that arrives while the patient is at the pharmacy sends them to the doctor next', async () => {
  const { ticketId, orderIds } = await addAfterDoctor({ ...ROJINA, ...SLOW });
  const lab = await staffCookie(LAB);
  await sampleNext(lab, [TODAY]);
  const current = await callToDesk(pharmacy);
  await attachReport(lab, { orderId: orderIds[0], result: 'Clear' });
  assert.equal((await readLastStop(ticketId)).department, 'Pharmacy');
  await giveTo(current);
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Sharma');
});

test('medicine that the doctor decided about again is not given twice', async () => {
  const { ticketId } = await addAfterDoctor({ ...ROJINA, isKept: true });
  const seen = { ticketId, doctor: 'Dr. Sharma', endedAt: now(), minutes: 5, summary: '' };
  const { id } = await addFinishedVisit(getPool(), seen);
  await addMedicine(id, 'Mouthwash');
  await query(
    `INSERT INTO payments (ticket_id, reason, status, marked_at) VALUES ($1, 'pharmacy', 'paid', $2)`,
    [ticketId, now()],
  );
  await query(
    `INSERT INTO stops (ticket_id, department_id, station_id, joined_at, sort_time, can_move, predicted_minutes)
     SELECT $1, department_id, id, $2, $2, true, 4 FROM stations WHERE name = 'Pharmacy 1'`,
    [ticketId, now()],
  );
  const { work } = await callToDesk(pharmacy);
  assert.deepEqual(work.medicines.map(({ name }) => name), ['Mouthwash']);
});

test('only the pharmacy can give medicine', async () => {
  assert.equal((await callRoute(give, { cookie: await staffCookie(LAB), body: {} })).status, 403);
});
