import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { buildIfEmpty, rebuildDatabase, rebuildWithScenario } from '@/db/build';
import { createDatabase } from '@/db/createDatabase';
import { timeInNepal } from '@/db/seed/dates';
import { checkPin } from '@/lib/auth/pin';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { dateInNepal } from '@/lib/time/clock';
import { WEEKDAYS } from '@/lib/time/weekdays';
import { setUpTestDatabase, withRollback } from '@/tests/integration/testDatabase';

setUpTestDatabase('data');

const SATURDAY_NIGHT = new Date('2026-12-26T23:30:00+05:45');
const JUST_AFTER_MIDNIGHT = new Date('2026-12-25T00:10:00+05:45');

for (const now of [SATURDAY_NIGHT, JUST_AFTER_MIDNIGHT]) {
  test(`the busy day works at ${now.toISOString()}`, async () => {
    await withTransaction((db) => rebuildWithScenario(db, now, 'busy-day'));
    const { stations } = await readDepartmentLine(getPool(), 1, now.getTime());

    for (const doctor of stations.slice(0, 3)) {
      assert.ok(doctor.worksToday && doctor.startsAt <= now && doctor.endsAt > now);
      assert.ok(doctor.currentPatient);
    }
    assert.deepEqual(stations.map((doctor) => doctor.waiting.length), [1, 3, 2, 0]);

    const { rows } = await getPool().query(
      `SELECT code FROM tickets WHERE department_id = 1 AND visit_date = $1`,
      [dateInNepal(now)],
    );
    assert.equal(rows.length, 15);

    const setting = await getPool().query(`SELECT value FROM settings WHERE key = 'last_opened_on'`);
    assert.equal(setting.rows[0].value, dateInNepal(now));
  });
}

for (const [clock, scenario] of [['10:43', 'busy-day'], ['11:13', 'busy-day'], ['11:19', 'least-work']]) {
  test(`${scenario} works at exactly ${clock}, when a booked time is near`, () =>
    withRollback((db) => rebuildWithScenario(db, timeInNepal('2026-12-22', clock), scenario)));
}

// 20 December 2026 is a Sunday.
for (const [weekday, date] of [20, 21, 22, 23, 24, 25, 26].map((day) => `2026-12-${day}`).entries()) {
  test(`on ${WEEKDAYS[weekday]}, nobody of the busy day is in a closed department`, () =>
    withRollback(async (db) => {
      await rebuildWithScenario(db, timeInNepal(date, '10:41'), 'busy-day');
      const { rows } = await db.query(
        `SELECT code, EXISTS (
           SELECT 1 FROM schedules
           JOIN stations ON stations.id = schedules.station_id
           WHERE stations.department_id = tickets.department_id AND weekday = $2
             AND NOT EXISTS (
               SELECT 1 FROM leaves
               WHERE leaves.station_id = stations.id AND $1 BETWEEN from_date AND to_date
             )
         ) AS "isOpen"
         FROM tickets WHERE visit_date = $1`,
        [date, weekday],
      );
      assert.equal(rows.length, 26);
      assert.deepEqual(rows.filter(({ isOpen }) => !isOpen), []);
    }));
}

test('made on a Tuesday, every doctor has only their usual days', () =>
  withRollback(async (db) => {
    await rebuildWithScenario(db, timeInNepal('2026-12-22', '10:41'), 'busy-day');
    const { rows } = await db.query(
      `SELECT name, array_agg(weekday ORDER BY weekday) AS days
       FROM schedules JOIN stations ON stations.id = station_id
       GROUP BY stations.id ORDER BY stations.id`,
    );
    assert.deepEqual(rows.map(({ name, days }) => [name, days.join('')]), [
      ['Dr. Karki', '012345'],
      ['Dr. Sharma', '024'],
      ['Dr. Thapa', '01234'],
      ['Dr. Rana', '135'],
      ['Dr. Gurung', '012345'],
      ['Dr. Joshi', '012345'],
      ['Dr. Pradhan', '125'],
      ['Dr. Lama', '24'],
      ['Dr. Shah', '025'],
    ]);
  }));

test('Mohan and nobody else has a senior card at the start', () =>
  withRollback(async (db) => {
    await rebuildDatabase(db, SATURDAY_NIGHT);
    const { rows } = await db.query(
      'SELECT name FROM priorities JOIN patients ON patients.id = priorities.patient_id',
    );
    assert.deepEqual(rows, [{ name: 'Mohan Rai' }]);
  }));

test('a paid or no-charge fee covers later visits to that clinic only', () =>
  withRollback(async (db) => {
    await rebuildDatabase(db, SATURDAY_NIGHT);
    const findCoveredClinics = () => db.query(
      `SELECT departments.name FROM payments
       JOIN tickets ON tickets.id = payments.ticket_id
       JOIN patients ON patients.id = tickets.patient_id
       JOIN departments ON departments.id = payments.department_id
       WHERE patients.name = 'Maya Tamang' AND payments.reason = 'ticket'
         AND payments.status IN ('paid', 'free') AND payments.covers_until >= $1`,
      [dateInNepal(SATURDAY_NIGHT)],
    );
    assert.deepEqual((await findCoveredClinics()).rows, [{ name: 'Medicine' }]);

    await db.query(`UPDATE payments SET status = 'free'`);
    assert.deepEqual((await findCoveredClinics()).rows, [{ name: 'Medicine' }]);
  }));

test('test PINs are stored hashed, with a different salt for each person', async () => {
  const { rows } = await getPool().query('SELECT staff_no, pin_hash FROM staff');
  const salts = rows.map((staff) => staff.pin_hash.split(':')[0]);
  assert.equal(new Set(salts).size, rows.length);

  const sharma = rows.find((staff) => staff.staff_no === '1002');
  assert.equal(await checkPin('100200', sharma.pin_hash), true);
});

test('db:setup leaves a database alone when it has any table', () =>
  withRollback(async (db) => {
    await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
    await db.query(`CREATE TABLE notes AS SELECT 'keep me' AS text`);
    assert.equal(await buildIfEmpty(db, SATURDAY_NIGHT), false);
    assert.equal((await db.query('SELECT text FROM notes')).rows[0].text, 'keep me');

    await db.query('DROP TABLE notes');
    assert.equal(await buildIfEmpty(db, SATURDAY_NIGHT), true);
    assert.equal((await db.query('SELECT id FROM departments')).rowCount, 8);
  }));

test('a database that is not ours is never emptied', async () => {
  const address = new URL(process.env.DATABASE_URL);
  address.pathname = '/postgres';
  await assert.rejects(createDatabase(address.href), /Refused/);

  const client = new pg.Client({ connectionString: address.href });
  await client.connect();
  await client.query('BEGIN');
  await assert.rejects(rebuildDatabase(client, SATURDAY_NIGHT), /Refused/);
  await client.end();
});
