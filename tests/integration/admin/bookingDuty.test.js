import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as listDuty, POST as saveDuty } from '@/app/api/admin/booking-duty/route';
import { getPool } from '@/lib/db/pool';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findTodaysBookingDoctors } from '@/lib/services/admin/bookingDuty/listBookingDays';
import { callRoute } from '@/tests/integration/callRoute';
import { idOf, query } from '@/tests/integration/hospital';
import { moveClockTo } from '@/tests/integration/signIn';
import { NOW, setUpTestDatabase } from '@/tests/integration/testDatabase';
import { adminCookie, dayIn, saveDoctor, agree } from '@/tests/integration/admin/adminHelpers';

// Dr. Karki takes the bookings of Medicine every day. On Tuesday, Dr. Thapa works 6 hours and
// Dr. Sharma 4.
setUpTestDatabase('admin_duty');
const TUE = 2;
let cookie;
beforeEach(async () => {
  moveClockTo(0);
  await query('DELETE FROM leaves');
  cookie = await adminCookie();
});

const medicineDuty = async () => (await callRoute(listDuty, { cookie })).body.departments[0];

async function goOnLeave(name, from, to = from) {
  await query('INSERT INTO leaves (station_id, from_date, to_date) VALUES ($1, $2, $3)', [
    await idOf('stations', name),
    from,
    to,
  ]);
}

/** Who takes the bookings of Medicine today, in the line and on the admin's pages. */
async function bookingDoctorToday() {
  const medicine = await idOf('departments', 'Medicine');
  const { stations } = await readDepartmentLine(getPool(), medicine, NOW.getTime());
  const inLine = stations.filter(({ isOnBookingDuty }) => isOnBookingDuty).map(({ id }) => id);
  const allClinics = await findTodaysBookingDoctors(getPool(), NOW.getTime());
  const [doctor] = await query(
    'SELECT id, name FROM stations WHERE department_id = $1 AND id = ANY($2)',
    [medicine, allClinics],
  );
  assert.deepEqual(inLine, doctor ? [doctor.id] : [], 'both places must agree');
  return doctor?.name ?? null;
}

test('when the usual doctor is on leave, the one who works longest takes the bookings', async () => {
  assert.equal(await bookingDoctorToday(), 'Dr. Karki');
  await goOnLeave('Dr. Karki', '2026-12-22');
  assert.equal(await bookingDoctorToday(), 'Dr. Thapa');
  await goOnLeave('Dr. Thapa', '2026-12-22');
  assert.equal(await bookingDoctorToday(), 'Dr. Sharma');
  await goOnLeave('Dr. Sharma', '2026-12-22');
  assert.equal(await bookingDoctorToday(), null);
});

test('the page lists the coming days on which someone else takes over', async () => {
  await goOnLeave('Dr. Karki', '2026-12-29', '2026-12-30');
  assert.deepEqual((await medicineDuty()).changes, [
    { date: '2026-12-29', usualName: 'Dr. Karki', standInName: 'Dr. Thapa' },
    { date: '2026-12-30', usualName: 'Dr. Karki', standInName: 'Dr. Thapa' },
  ]);
});

async function save(changes, version) {
  const duty = await medicineDuty();
  const days = duty.days.map(({ weekday, stationId }) => ({
    weekday,
    stationId: weekday in changes ? changes[weekday] : stationId,
  }));
  const body = { departmentId: duty.id, version: version ?? duty.version, days };
  return callRoute(saveDuty, { cookie, body });
}

test('the admin chooses another doctor, or nobody', async () => {
  const { version } = await medicineDuty();
  assert.equal((await save({ [TUE]: await idOf('stations', 'Dr. Sharma') })).status, 200);
  assert.equal(await bookingDoctorToday(), 'Dr. Sharma');
  assert.equal((await save({ [TUE]: null })).status, 200);
  assert.equal(await bookingDoctorToday(), null);

  const late = await save({ [TUE]: await idOf('stations', 'Dr. Thapa') }, version);
  assert.deepEqual([late.status, late.body.error.code], [409, 'changed_by_other']);
  assert.equal((await save({ [TUE]: await idOf('stations', 'Dr. Karki') })).status, 200);
});

test('a doctor who does not work on that day, or of another department, is refused', async () => {
  for (const [weekday, name] of [[1, 'Dr. Sharma'], [TUE, 'Dr. Joshi']]) {
    const { status, body } = await save({ [weekday]: await idOf('stations', name) });
    assert.equal(status, 409);
    assert.match(body.error.fields[`days.${weekday}.stationId`], /^Choose a doctor who works on/);
  }
});

test('a doctor who stops working on a day hands the bookings of that day over', async () => {
  const days = [];
  for (const weekday of [0, 1, 3, 4, 5]) days.push(await dayIn('Room 1', weekday, '10:00', '17:00'));
  const { question, answer } = await agree((more) => saveDoctor(cookie, 'Dr. Karki', { days, ...more }));
  assert.match(question, /Dr. Thapa takes the bookings on Tuesday from now on\./);
  assert.equal(answer.status, 200);
  assert.equal(await bookingDoctorToday(), 'Dr. Thapa');
});
