import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, beforeEach, test } from 'node:test';
import { GET as openFile } from '@/app/api/reports/[id]/file/route';
import {
  addAfterDoctor,
  attachReport,
  LAB,
  PNG,
  sampleNext,
  TODAY,
} from '@/tests/integration/afterDoctor';
import { idOf, query, readLastStop, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('report_files');
before(async () => {
  process.env.REPORTS_FOLDER = await mkdtemp(path.join(tmpdir(), 'sajilo-reports-'));
});
after(() => rm(process.env.REPORTS_FOLDER, { recursive: true }));

let lab;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  lab = await staffCookie(LAB);
});

const png = (bytes = PNG) => new File([bytes], 'report.png', { type: 'image/png' });
const savedFiles = () => readdir(process.env.REPORTS_FOLDER);
const open = (cookie, id) =>
  openFile(new Request('http://test', { headers: { cookie } }), { params: Promise.resolve({ id }) });

/** Gita waits in the hospital for one report. */
async function addWaiting() {
  const visit = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests: ['Urine'] });
  await sampleNext(lab, [TODAY]);
  return { ...visit, orderId: visit.orderIds[0] };
}

async function readOrder(id) {
  return (await query('SELECT status, result, file FROM lab_orders WHERE id = $1', [id]))[0];
}

test('a file is kept under a random name, and only its patient and doctor can open it', async () => {
  const { orderId } = await addWaiting();
  assert.equal((await attachReport(lab, { orderId, file: png() })).status, 200);
  const { file, result } = await readOrder(orderId);
  assert.match(file, /^[0-9a-f-]{36}\.png$/);
  assert.equal(result, null);

  const own = await open(await patientCookie('9800000003'), orderId);
  assert.deepEqual([own.status, own.headers.get('Content-Type')], [200, 'image/png']);
  assert.equal(own.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(new Uint8Array(await own.arrayBuffer()), PNG);
  assert.equal((await open(await staffCookie('1002'), orderId)).status, 200);

  for (const cookie of [await patientCookie('9800000002'), await staffCookie('1003')]) {
    const refused = await open(cookie, orderId);
    assert.equal(refused.status, 404);
    assert.equal((await refused.json()).error.message, 'We could not find this report.');
  }
  for (const staffNo of ['2001', '3001', '5001', '9001']) {
    assert.equal((await open(await staffCookie(staffNo), orderId)).status, 403);
  }
  assert.equal((await open('', orderId)).status, 401);
});

test('a doctor whom the patient left unseen cannot open the file', async () => {
  const { orderId, ticketId } = await addWaiting();
  await attachReport(lab, { orderId, file: png() });
  const drThapa = await staffCookie('1003');
  await query('UPDATE stops SET station_id = $2 WHERE ticket_id = $1 AND status = $3', [
    ticketId,
    await idOf('stations', 'Dr. Thapa'),
    'waiting',
  ]);
  const { id } = await readLastStop(ticketId);
  for (const [status, answer] of [
    ['waiting', 200],
    ['called', 200],
    ['serving', 200],
    ['done', 200],
    ['cancelled', 404],
    ['missed', 404],
  ]) {
    await query('UPDATE stops SET status = $2 WHERE id = $1', [id, status]);
    assert.equal((await open(drThapa, orderId)).status, answer);
  }
});

test('a link that fails opens a page to read, and not data', async () => {
  const headers = { cookie: await patientCookie('9800000002'), accept: 'text/html,*/*' };
  const { orderId } = await addWaiting();
  await attachReport(lab, { orderId, file: png() });
  const params = Promise.resolve({ id: orderId });
  const response = await openFile(new Request('http://test', { headers }), { params });
  assert.deepEqual([response.status, response.headers.get('Location')], [303, '/report-not-opened']);
});

test('it is written down which staff touched the record', async () => {
  await query('DELETE FROM access_log');
  const { orderId } = await addWaiting();
  await attachReport(lab, { orderId, file: png() });
  await open(await staffCookie('1002'), orderId);
  await open(await patientCookie('9800000003'), orderId);
  const rows = await query('SELECT staff_id, patient_id, action FROM access_log ORDER BY id');
  const patient_id = await idOf('patients', 'Gita Basnet');
  const labStaff = await idOf('staff', 'Rekha Shakya');
  assert.deepEqual(rows, [
    { staff_id: labStaff, patient_id, action: 'sample' },
    { staff_id: labStaff, patient_id, action: 'report attached' },
    { staff_id: await idOf('staff', 'Dr. Sharma'), patient_id, action: 'report' },
  ]);
});

test('a report with nothing in it is refused, and the patient does not move', async () => {
  const { orderId, ticketId } = await addWaiting();
  for (const result of [undefined, '', '   ']) {
    const { status, body } = await attachReport(lab, { orderId, result });
    assert.deepEqual([status, body.error.fields], [400, { result: 'Add the result or a file.' }]);
  }
  assert.equal((await readLastStop(ticketId)).department, 'Lab');
});

test('a wrong, empty, changed or huge file is refused and nothing is kept', async () => {
  const { orderId } = await addWaiting();
  const before = await savedFiles();
  const page = new TextEncoder().encode('<script>alert(1)</script>');
  const fiveMegabytes = new Uint8Array(5 * 1024 * 1024 + 1);
  fiveMegabytes.set(PNG);
  for (const [file, message] of [
    [new File([page], 'a.html', { type: 'text/html' }), 'Choose a PDF, JPG or PNG file.'],
    [new File([page], 'a.pdf', { type: 'application/pdf' }), 'Choose a PDF, JPG or PNG file.'],
    [png(new Uint8Array()), 'This file is empty. Choose another one.'],
    [png(fiveMegabytes), 'This file is too big. Choose one of 5 MB or less.'],
  ]) {
    const { status, body } = await attachReport(lab, { orderId, file });
    assert.deepEqual([status, body.error.fields.file], [400, message]);
  }
  const huge = await attachReport(lab, { orderId, file: png(), size: 900_000_000 });
  assert.equal(huge.status, 413);
  assert.equal((await readOrder(orderId)).status, 'sampled');
  assert.deepEqual(await savedFiles(), before);
});

test('a report can be attached only once, even when it is sent twice together', async () => {
  const { orderId } = await addWaiting();
  const before = (await savedFiles()).length;
  const answers = await Promise.all([1, 2].map(() => attachReport(lab, { orderId, file: png() })));
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const { body } = await attachReport(lab, { orderId, result: 'Another result' });
  assert.equal(body.error.message, 'This report was already attached.');
  assert.equal((await readOrder(orderId)).result, null);
  assert.equal((await savedFiles()).length, before + 1);
});

test('a report cannot be attached before the lab has a sample, or to nothing', async () => {
  const { orderIds } = await addAfterDoctor({ patient: 'Laxmi KC', tests: ['Urine'] });
  assert.equal((await attachReport(lab, { orderId: orderIds[0], result: 'x' })).status, 409);
  assert.equal((await attachReport(lab, { orderId: 999_999, result: 'x' })).status, 404);
  assert.equal((await attachReport(lab, { orderId: 'abc', result: 'x' })).status, 400);
});
