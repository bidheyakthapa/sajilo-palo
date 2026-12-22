import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { POST as attach } from '@/app/api/lab/reports/route';
import { POST as takeSample } from '@/app/api/lab/sample/route';
import { minutesBefore } from '@/db/seed/dates';
import { insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addPayment, addStop, addTicket } from '@/db/seed/tickets';
import { getPool } from '@/lib/db/pool';
import { dateInNepal, now } from '@/lib/time/clock';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';

export const LAB = '4001';
export const PHARMACY = '5001';
export const TODAY = '2026-12-22';
export const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

/**
 * Someone whom Dr. Sharma saw 5 minutes ago, now in line at a desk. Medicine is paid unless
 * `isKept`. Returns { ticketId, consultationId, orderIds }.
 */
export async function addAfterDoctor(options) {
  const { patient, tests = [], medicines = [], isKept = false, at, doctor = 'Dr. Sharma' } = options;
  const db = getPool();
  const time = now();
  const endedAt = minutesBefore(time, 5);
  const { id: ticketId } = await addTicket(db, {
    patient,
    department: 'Medicine',
    visitDate: dateInNepal(time),
    arrivedAt: minutesBefore(time, 40),
  });
  const seen = { ticketId, doctor, endedAt, minutes: 10, summary: options.summary ?? 'Viral fever. Rest.' };
  const { id: consultationId } = await addFinishedVisit(db, seen);

  const orderIds = [];
  for (const name of tests) {
    const order = { consultation_id: consultationId, test_id: await idOf('tests', name) };
    orderIds.push((await insertRow(db, 'lab_orders', order)).id);
  }
  for (const name of medicines) await addMedicine(consultationId, name);
  const reasons = [tests.length > 0 && 'lab', medicines.length > 0 && !isKept && 'pharmacy'];
  for (const reason of reasons.filter(Boolean)) {
    await addPayment(db, { ticketId, reason, status: 'paid', at: endedAt });
  }
  if (at) await addStop(db, { ticketId, at, joinedAt: time, minutes: 5 });
  return { ticketId, consultationId, orderIds };
}

export async function addMedicine(consultationId, name) {
  return insertRow(getPool(), 'prescriptions', {
    consultation_id: consultationId,
    medicine_id: await idOf('medicines', name),
    morning: true,
    day: false,
    night: true,
    days: 3,
  });
}

/** Calls the next patient to a desk and returns what the screen shows about them. */
export async function callToDesk(cookie) {
  await callRoute(callNext, { cookie, body: {} });
  return (await callRoute(readCounter, { cookie })).body.current;
}

/** Takes the samples of the next patient. `days` has the day of each report. */
export async function sampleNext(cookie, days) {
  const { stopId, work } = await callToDesk(cookie);
  const tests = work.tests.map(({ orderId }, index) => ({ orderId, expectedOn: days[index] }));
  return callRoute(takeSample, { cookie, body: { stopId, tests } });
}

/** Sends the form of the lab. `file` is a File, and `size` pretends to be another length. */
export async function attachReport(cookie, { orderId, result, file, size }) {
  const form = new FormData();
  form.append('orderId', String(orderId));
  if (result !== undefined) form.append('result', result);
  if (file) form.append('file', file);
  const packed = new Request('http://test/api', { method: 'POST', body: form });
  const body = await packed.arrayBuffer();
  const request = new Request('http://test/api', {
    method: 'POST',
    body,
    headers: {
      cookie,
      'Content-Type': packed.headers.get('Content-Type'),
      'Content-Length': String(size ?? body.byteLength),
    },
  });
  const response = await attach(request, { params: Promise.resolve({}) });
  return { status: response.status, body: await response.json() };
}

/** Signs in the lab again on a later day, because the desk was freed overnight. */
export async function labCookieOnDay(days) {
  moveClockTo(days * 24 * 60);
  return staffCookie(LAB);
}
