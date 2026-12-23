import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GET as clinics } from '@/app/api/clinics/route';
import { GET as prepare } from '@/app/api/check-in/route';
import { POST as openHistory } from '@/app/api/consult/history/route';
import { GET as waitingRoom } from '@/app/api/screen/waiting-room/[id]/route';
import { GET as doctorScreen } from '@/app/api/station/doctor/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { GET as listTickets } from '@/app/api/ticket/route';
import { callRoute } from '@/tests/integration/callRoute';
import { press, saveVisit, SHARMA, startNext } from '@/tests/integration/doctor';
import { idOf, putInLine, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('doctor_privacy');

const SECRET = 'Rule out chest infection';

test('private notes are in no answer that a patient can get', async () => {
  moveClockTo(0);
  const doctor = await staffCookie(SHARMA);
  const { ticketId } = await putInLine({ patient: 'Sita Rai', at: 'Dr. Sharma' });
  const visit = { privateNotes: SECRET, patientSummary: 'Rest at home.', tests: ['Urine'] };
  const saved = await saveVisit(doctor, await startNext(doctor), visit);
  assert.ok(!JSON.stringify(saved.body).includes(SECRET));

  const cookie = await patientCookie('9800000001');
  const params = { id: ticketId };
  const medicine = { id: await idOf('departments', 'Medicine') };
  for (const minutes of [0.05, 1, 60]) {
    moveClockTo(minutes);
    const answers = [
      await callRoute(readTicket, { cookie, params }),
      await callRoute(listTickets, { cookie }),
      await callRoute(prepare, { cookie }),
      await callRoute(clinics, { cookie }),
      await callRoute(waitingRoom, { params: medicine }),
    ];
    for (const { status, body } of answers) {
      assert.equal(status, 200);
      assert.ok(!/chest|privateNotes|private_notes/i.test(JSON.stringify(body)));
    }
  }
  assert.equal((await callRoute(doctorScreen, { cookie })).status, 403);
  const patientId = await idOf('patients', 'Sita Rai');
  assert.equal((await press(openHistory, cookie, { patientId })).status, 403);
});

test('opening the history shows the notes and writes down who opened it', async () => {
  const doctor = await staffCookie(SHARMA);
  const patientId = await idOf('patients', 'Sita Rai');
  const { body } = await press(openHistory, doctor, { patientId });
  assert.deepEqual([body[0].privateNotes, body[0].doctorName], [SECRET, 'Dr. Sharma']);
  const log = await query('SELECT staff_id, patient_id, action FROM access_log');
  assert.deepEqual(log, [
    { staff_id: await idOf('staff', 'Dr. Sharma'), patient_id: patientId, action: 'history' },
  ]);
});

test('a doctor cannot open someone they never saw, and that is not logged', async () => {
  const patientId = await idOf('patients', 'Sita Rai');
  const answer = await press(openHistory, await staffCookie('1008'), { patientId });
  assert.equal(answer.status, 404);
  assert.equal((await query('SELECT 1 FROM access_log')).length, 1);
  for (const staffNo of ['2001', '3001', '4001', '5001', '9001']) {
    assert.equal((await press(openHistory, await staffCookie(staffNo), { patientId })).status, 403);
  }
});

test('having been in the line is not enough: the doctor must have seen them', async () => {
  await sendEveryoneHome();
  const cookie = await staffCookie('1003');
  const patientId = await idOf('patients', 'Sita Rai');
  const { stopId } = await putInLine({ patient: 'Sita Rai', at: 'Dr. Thapa' });
  const open = async (status) => {
    await query('UPDATE stops SET status = $2 WHERE id = $1', [stopId, status]);
    return (await press(openHistory, cookie, { patientId })).status;
  };
  for (const status of ['waiting', 'called', 'serving', 'done']) {
    assert.equal(await open(status), 200, status);
  }
  for (const status of ['cancelled', 'missed']) assert.equal(await open(status), 404, status);
});
