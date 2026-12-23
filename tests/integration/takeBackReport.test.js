import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { GET as listReports } from '@/app/api/lab/reports/route';
import { POST as takeBack } from '@/app/api/lab/reports/take-back/route';
import { GET as openFile } from '@/app/api/reports/[id]/file/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readVisit } from '@/app/api/visits/[id]/route';
import { now } from '@/lib/time/clock';
import {
  addAfterDoctor,
  attachReport,
  LAB,
  PNG,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { callRoute } from '@/tests/integration/callRoute';
import { query, readLastStop, readTicketStatus, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('take_back');
before(async () => {
  process.env.REPORTS_FOLDER = await mkdtemp(path.join(tmpdir(), 'sajilo-reports-'));
});
after(() => rm(process.env.REPORTS_FOLDER, { recursive: true }));

const GITA = '9800000003';
const DR_SHARMA = '1002';
let lab;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await query('DELETE FROM lab_orders');
  lab = await staffCookie(LAB);
});

/** Gita has a report with a file. It was due on `day`. */
async function addReported(day) {
  const visit = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests: ['Urine'] });
  await sampleNext(lab, [day]);
  const [orderId] = visit.orderIds;
  const file = new File([PNG], 'a.png', { type: 'image/png' });
  await attachReport(lab, { orderId, result: 'Of someone else', file });
  return { ...visit, orderId };
}

const press = (orderId, cookie = lab) => callRoute(takeBack, { cookie, body: { orderId } });

async function readOrder(id) {
  const columns = 'status, result, file, reported_at';
  return (await query(`SELECT ${columns} FROM lab_orders WHERE id = $1`, [id]))[0];
}

test('the report leaves the phone, the file is deleted, and the patient waits again', async () => {
  const { orderId, ticketId } = await addReported(TODAY);
  assert.equal((await readLastStop(ticketId)).station, 'Dr. Sharma');

  const { status, body } = await press(orderId);
  assert.equal(status, 200);
  assert.match(body.message, /waits here for the report/);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.status, await readTicketStatus(ticketId)], ['cancelled', 'active']);
  assert.deepEqual(await readOrder(orderId), {
    status: 'sampled',
    result: null,
    file: null,
    reported_at: null,
  });
  assert.deepEqual(await readdir(process.env.REPORTS_FOLDER), []);

  const cookie = await patientCookie(GITA);
  const visit = (await callRoute(readVisit, { cookie, params: { id: ticketId } })).body;
  assert.deepEqual([visit.reports[0].isReady, visit.reports[0].result], [false, null]);
  const opened = await openFile(new Request('http://test', { headers: { cookie } }), {
    params: Promise.resolve({ id: orderId }),
  });
  assert.equal(opened.status, 404);
});

test('the test is in the list to send again, and the right report brings the patient back', async () => {
  const { orderId, ticketId } = await addReported(TODAY);
  const before = (await callRoute(listReports, { cookie: lab })).body;
  assert.deepEqual([before.reports.length, before.sent[0].orderId], [0, orderId]);
  await press(orderId);
  const after = (await callRoute(listReports, { cookie: lab })).body;
  assert.deepEqual([after.reports[0].orderId, after.sent.length], [orderId, 0]);

  assert.equal((await attachReport(lab, { orderId, result: 'Normal' })).status, 200);
  const stop = await readLastStop(ticketId);
  assert.deepEqual([stop.station, stop.status], ['Dr. Sharma', 'waiting']);
});

test('a patient at home stays at home, with the free return visit', async () => {
  const { orderId, ticketId } = await addReported('2026-12-27');
  await press(orderId);
  assert.equal(await readTicketStatus(ticketId), 'waiting_report');
});

test('it is possible at once after two missed calls, and not only the next morning', async () => {
  const { orderId, ticketId } = await addReported(TODAY);
  await query(`UPDATE stops SET status = 'missed' WHERE ticket_id = $1 AND status = 'waiting'`, [
    ticketId,
  ]);
  await query(`UPDATE tickets SET status = 'missed' WHERE id = $1`, [ticketId]);
  const { sent } = (await callRoute(listReports, { cookie: lab })).body;
  assert.deepEqual(sent.map((report) => report.orderId), [orderId]);
  assert.equal((await press(orderId)).status, 200);
});

test('it is refused once the doctor has called or seen the patient', async () => {
  const { orderId, ticketId } = await addReported(TODAY);
  await callRoute(callNext, { cookie: await staffCookie(DR_SHARMA), body: {} });
  const message = 'The doctor already has this report. Please tell Dr. Sharma now.';
  for (const status of ['called', 'serving', 'done']) {
    const { id } = await readLastStop(ticketId);
    const startedAt = status === 'called' ? null : now();
    await query('UPDATE stops SET status = $2, started_at = $3 WHERE id = $1', [
      id,
      status,
      startedAt,
    ]);
    const { status: answer, body } = await press(orderId);
    assert.deepEqual([answer, body.error.message], [409, message]);
  }
  assert.equal((await readOrder(orderId)).result, 'Of someone else');
  assert.equal((await readdir(process.env.REPORTS_FOLDER)).length, 1);
});

test('calling the patient and taking back at the same moment never do both', async () => {
  const doctor = await staffCookie(DR_SHARMA);
  for (let round = 0; round < 5; round += 1) {
    await sendEveryoneHome();
    const { orderId, ticketId } = await addReported(TODAY);
    await Promise.all([press(orderId), callRoute(callNext, { cookie: doctor, body: {} })]);
    const isBack = (await readOrder(orderId)).status === 'reported';
    assert.equal((await readLastStop(ticketId)).status, isBack ? 'called' : 'cancelled');
  }
});

test('attaching and taking back are both written down, and a second press is refused', async () => {
  await query('DELETE FROM access_log');
  const { orderId } = await addReported(TODAY);
  const answers = await Promise.all([press(orderId), press(orderId)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const rows = await query('SELECT action FROM access_log ORDER BY id');
  assert.deepEqual(rows.map(({ action }) => action), [
    'sample',
    'report attached',
    'report taken back',
  ]);
});

test('only the lab can take a report back', async () => {
  const { orderId } = await addReported(TODAY);
  for (const cookie of [await staffCookie(DR_SHARMA), await patientCookie(GITA)]) {
    assert.equal((await press(orderId, cookie)).status, 403);
  }
  assert.equal((await press(999_999)).status, 404);
});
