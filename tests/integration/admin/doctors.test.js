import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { POST as saveDoctorRoute } from '@/app/api/admin/doctors/[id]/route';
import { POST as letDoctorGo } from '@/app/api/admin/doctors/[id]/left/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query, sendEveryoneHome, takeNumber, scannedCookie } from '@/tests/integration/hospital';
import { moveClockTo } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';
import {
  addDoctor,
  adminCookie,
  cancelAllBookings,
  dayIn,
  readDoctor,
  saveDoctor,
} from '@/tests/integration/admin/adminHelpers';

setUpTestDatabase('admin_doctors');
const [SUN, MON, TUE] = [0, 1, 2];
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await sendEveryoneHome();
  await cancelAllBookings();
  cookie = await adminCookie();
});

async function newDoctor(changes) {
  return {
    name: 'Dr. Rai',
    staffNo: '1010',
    pin: '123456',
    departmentId: await idOf('departments', 'Skin'),
    days: [await dayIn('Room 6', MON)],
    breaks: [{ label: 'Tea', startsAt: '11:30', minutes: 15 }],
    ...changes,
  };
}

test('a new doctor can sign in and is in the list', async () => {
  const answer = await addDoctor(cookie, await newDoctor());
  assert.equal(answer.status, 200);
  const doctor = await readDoctor(cookie, 'Dr. Rai');
  assert.equal(doctor.departmentName, 'Skin');
  assert.deepEqual(doctor.days.map(({ weekday, startsAt }) => [weekday, startsAt]), [[MON, '10:00']]);
  const signIn = await callRoute(staffSignIn, { body: { staffNo: '1010', pin: '123456' } });
  assert.equal(signIn.status, 200);
});

test('a new doctor who works today gets patients at once', async () => {
  const skin = { staffNo: '1015', name: 'Dr. Tuladhar', days: [await dayIn('Room 1', 6), await dayIn('Room 8', TUE, '07:00', '09:00')] };
  assert.equal((await addDoctor(cookie, await newDoctor(skin))).status, 200);
  await query(`DELETE FROM schedules WHERE station_id = $1 AND weekday = 2`, [await idOf('stations', 'Dr. Lama')]);
  const eye = { staffNo: '1016', name: 'Dr. Eye', departmentId: await idOf('departments', 'Eye'), days: [await dayIn('Room 7', TUE)] };
  assert.equal((await addDoctor(cookie, await newDoctor(eye))).status, 200);
  assert.equal((await takeNumber(await scannedCookie('9800000001'), 'Sita Rai', 'Eye')).status, 200);
});

test('a staff number that is taken is refused, and nothing is left behind', async () => {
  const { status, body } = await addDoctor(cookie, await newDoctor({ staffNo: '1002', name: 'Dr. Twice', days: [await dayIn('Room 8', 4)] }));
  assert.deepEqual([status, body.error.fields], [409, { staffNo: '1002 is the number of Dr. Sharma. Choose another.' }]);
  assert.equal((await query(`SELECT 1 FROM stations WHERE name = 'Dr. Twice'`)).length, 0);
});

test('two doctors cannot have one room at the same time', async () => {
  const days = [await dayIn('Room 2', SUN, '11:00', '16:00')];
  const { status, body } = await saveDoctor(cookie, 'Dr. Thapa', { days });
  assert.equal(status, 409);
  const message = 'Dr. Sharma has Room 2 on Sunday, 10:00 to 2:00.';
  assert.equal(body.error.message, message);
  assert.deepEqual(body.error.fields, { 'days.0.roomId': message });
});

test('one room right after another doctor, or on another day, is fine', async () => {
  const after = [await dayIn('Room 2', SUN, '14:00', '16:00'), await dayIn('Room 2', MON)];
  const details = await newDoctor({ staffNo: '1011', name: 'Dr. After', days: after });
  assert.equal((await addDoctor(cookie, details)).status, 200);
});

test('two admins who give one room to two doctors at the same moment do not both succeed', async () => {
  const [skin, eye] = [await idOf('departments', 'Skin'), await idOf('departments', 'Eye')];
  const days = [await dayIn('Room 9', 6)];
  const answers = await Promise.all([
    addDoctor(cookie, await newDoctor({ staffNo: '1012', name: 'Dr. One', departmentId: skin, days })),
    addDoctor(cookie, await newDoctor({ staffNo: '1013', name: 'Dr. Two', departmentId: eye, days })),
  ]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test('two admins who save one doctor at the same moment: the second is told and sees it', async () => {
  const send = (minutes) => saveDoctor(cookie, 'Dr. Gurung', { breaks: [{ label: 'Lunch', startsAt: '12:00', minutes }] });
  const answers = await Promise.all([send(15), send(45)]);
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
  const refused = answers.find(({ status }) => status === 409);
  assert.equal(refused.body.error.code, 'changed_by_other');
});

test('a form that stays open can be saved again with the version it got back', async () => {
  const { id, version, departmentId, days } = await readDoctor(cookie, 'Dr. Joshi');
  const params = { id: String(id) };
  const save = (body) =>
    callRoute(saveDoctorRoute, { cookie, params, body: { name: 'Dr. Joshi', departmentId, days, ...body } });
  const breaks = [{ label: 'Tea', startsAt: '14:00', minutes: 15 }, { label: 'Lunch', startsAt: '12:00', minutes: 30 }];
  const first = await save({ version, breaks });
  assert.deepEqual([first.status, first.body.question], [200, null]);
  assert.equal((await save({ version, breaks: [] })).status, 409, 'the old version');
  assert.equal((await save({ version: first.body.version, breaks: [] })).status, 200);
});

test('a made-up room, department or doctor is refused', async () => {
  const wrongRoom = { ...(await dayIn('Room 6', MON)), roomId: 9999 };
  const answer = await addDoctor(cookie, await newDoctor({ staffNo: '1014', days: [wrongRoom] }));
  assert.deepEqual(answer.body.error.fields, {
    'days.0.roomId': 'We could not find this room. Choose another.',
  });
  for (const departmentId of [9999, await idOf('departments', 'Lab')]) {
    const answer = await addDoctor(cookie, await newDoctor({ staffNo: '1014', departmentId }));
    assert.deepEqual(answer.body.error.fields, { departmentId: 'Choose a department.' });
  }
});

test('a doctor with patients cannot change department, and one without can', async () => {
  const skin = await idOf('departments', 'Skin');
  await query(`UPDATE appointments SET status = 'booked' WHERE id = (SELECT min(id) FROM appointments WHERE station_id = $1)`, [await idOf('stations', 'Dr. Karki')]);
  const refused = await saveDoctor(cookie, 'Dr. Karki', { departmentId: skin });
  assert.equal(refused.status, 409);
  assert.match(refused.body.error.message, /1 patient is waiting, booked/);

  const days = [await dayIn('Room 9', MON)];
  assert.equal((await saveDoctor(cookie, 'Dr. Rana', { departmentId: skin, days })).status, 200);
  assert.equal((await readDoctor(cookie, 'Dr. Rana')).departmentName, 'Skin');
  const [staff] = await query(`SELECT department_id FROM staff WHERE name = 'Dr. Rana'`);
  assert.equal(staff.department_id, skin);
});

test('saving a doctor and saying that they have left at the same moment never fails', async () => {
  const department = await idOf('departments', 'Skin');
  for (let round = 0; round < 8; round += 1) {
    const name = `Dr. Round ${'abcdefgh'[round]}`;
    const day = await dayIn('Room 9', 5, '07:00', '08:00');
    const added = await addDoctor(cookie, await newDoctor({ staffNo: `12${round}0`, name, departmentId: department, days: [day], breaks: [] }));
    const params = { id: String(added.body.id) };
    const leave = (body) => callRoute(letDoctorGo, { cookie, params, body });
    const { question } = (await leave({})).body;
    const answers = await Promise.all([
      saveDoctor(cookie, name, { days: [{ ...day, endsAt: '09:00' }] }),
      leave({ agreedTo: question }),
    ]);
    for (const { status } of answers) assert.ok(status === 200 || status === 409, `status ${status}`);
    assert.equal(answers[1].status, 200);
  }
});
