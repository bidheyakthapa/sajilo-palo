import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insertRow } from '@/db/seed/rows';
import { listFreeDays } from '@/lib/services/booking/freeTimes';
import { formatTime } from '@/lib/time/clock';
import { idOf } from '@/tests/integration/hospital';
import { NOW, setUpTestDatabase, withRollback } from '@/tests/integration/testDatabase';

// Dr. Sharma works on Sunday, Tuesday and Thursday from 10:00 to 14:00, with tea at 11:30
// and lunch at 13:00. Today is Tuesday 22 December, 10:41.
setUpTestDatabase('free_times');
const time = NOW.getTime();

const at = (date, clock) => new Date(`${date}T${clock}:00+05:45`);
const sharma = () => idOf('stations', 'Dr. Sharma');

async function bookTime(db, { patient = 'Hari Shrestha', doctor = 'Dr. Sharma', startsAt, status }) {
  return insertRow(db, 'appointments', {
    patient_id: await idOf('patients', patient),
    station_id: await idOf('stations', doctor),
    starts_at: startsAt,
    kind: 'booking',
    status: status ?? 'booked',
  });
}

async function findFirstFreeTime(db, stationId, fromDate, time) {
  const [day] = await listFreeDays(db, { stationId, fromDate }, time);
  return day?.times[0] ?? null;
}

test('the first free time on a day the doctor works is when they start', async () => {
  await withRollback(async (db) => {
    const first = await findFirstFreeTime(db, await sharma(), '2026-12-29', time);
    assert.deepEqual(first, at('2026-12-29', '10:00'));
  });
});

test('from a Friday or a Saturday, the first free time is on the next working day', async () => {
  await withRollback(async (db) => {
    for (const dayOff of ['2026-12-25', '2026-12-26']) {
      const first = await findFirstFreeTime(db, await sharma(), dayOff, time);
      assert.deepEqual(first, at('2026-12-27', '10:00'));
    }
  });
});

test('breaks and taken times are left out, and a cancelled time is free again', async () => {
  await withRollback(async (db) => {
    await bookTime(db, { startsAt: at('2026-12-24', '10:15') });
    await bookTime(db, { startsAt: at('2026-12-24', '10:30'), status: 'cancelled' });
    const search = { stationId: await sharma(), fromDate: '2026-12-24', dayCount: 1 };
    const [{ times }] = await listFreeDays(db, search, time);
    assert.deepEqual(times.map(formatTime), [
      '10:00', '10:30', '10:45', '11:00', '11:15', '11:45',
      '12:00', '12:15', '12:30', '12:45', '1:30', '1:45',
    ]);
  });
});

test('bookings and follow-ups fill one daily limit together', async () => {
  await withRollback(async (db) => {
    await db.query(`UPDATE departments SET daily_limit = 2 WHERE name = 'Medicine'`);
    const booking = await bookTime(db, { startsAt: at('2026-12-24', '10:00') });
    const followUp = await bookTime(db, { patient: 'Gita Basnet', startsAt: at('2026-12-24', '10:15') });
    await db.query(`UPDATE appointments SET kind = 'follow_up' WHERE id = $1`, [followUp.id]);

    const first = await findFirstFreeTime(db, await sharma(), '2026-12-24', time);
    assert.deepEqual(first, at('2026-12-27', '10:00'));

    // Someone who only moves within that day must not be stopped by their own appointment.
    const search = { stationId: await sharma(), fromDate: '2026-12-24', dayCount: 1 };
    const own = await listFreeDays(db, { ...search, exceptAppointmentId: booking.id }, time);
    assert.deepEqual(own[0].times[0], at('2026-12-24', '10:00'));
  });
});

test('days on leave are left out, and a doctor who has left has no time at all', async () => {
  await withRollback(async (db) => {
    const leave = { station_id: await sharma(), from_date: '2026-12-24', to_date: '2026-12-29' };
    await insertRow(db, 'leaves', leave);
    const first = await findFirstFreeTime(db, await sharma(), '2026-12-23', time);
    assert.deepEqual(first, at('2026-12-31', '10:00'));

    await db.query('DELETE FROM schedules WHERE station_id = $1', [await sharma()]);
    assert.equal(await findFirstFreeTime(db, await sharma(), '2026-12-23', time), null);
  });
});

test('today has only the times that are left, and none after the doctor has gone home', async () => {
  await withRollback(async (db) => {
    const today = '2026-12-22';
    const search = async (now) => findFirstFreeTime(db, await sharma(), today, now.getTime());
    assert.deepEqual(await search(NOW), at(today, '10:45'));
    assert.deepEqual(await search(at(today, '13:50')), at('2026-12-24', '10:00'));

    await db.query(`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Sharma'`);
    assert.deepEqual(await search(NOW), at('2026-12-24', '10:00'));
  });
});

test('with a department, each day has the doctor on booking duty', async () => {
  await withRollback(async (db) => {
    const departmentId = await idOf('departments', 'Medicine');
    await db.query('UPDATE booking_duty SET station_id = $1 WHERE department_id = $2 AND weekday = 4', [
      await sharma(),
      departmentId,
    ]);
    const search = { departmentId, fromDate: '2026-12-23', dayCount: 5 };
    const days = await listFreeDays(db, search, time);
    const karki = await idOf('stations', 'Dr. Karki');
    assert.deepEqual(days.map(({ date, stationId }) => [date, stationId]), [
      ['2026-12-23', karki],
      ['2026-12-24', await sharma()],
      ['2026-12-25', karki],
      ['2026-12-27', karki],
    ]);
  });
});
