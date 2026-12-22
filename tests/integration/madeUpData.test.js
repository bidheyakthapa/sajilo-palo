import assert from 'node:assert/strict';
import { scryptSync } from 'node:crypto';
import { test } from 'node:test';
import pg from 'pg';
import { rebuildDatabase, rebuildWithScenario } from '../../db/build.js';
import { createDatabase } from '../../db/createDatabase.js';
import { getPool } from '../../lib/db/pool.js';
import { withTransaction } from '../../lib/db/transaction.js';
import { readDepartmentLine } from '../../lib/repositories/departmentLine.js';
import { dateInNepal } from '../../lib/time/clock.js';
import { setUpTestDatabase } from './testDatabase.js';

setUpTestDatabase('data');

const SATURDAY_NIGHT = new Date('2026-12-26T23:30:00+05:45');
const JUST_AFTER_MIDNIGHT = new Date('2026-12-25T00:10:00+05:45');

for (const now of [SATURDAY_NIGHT, JUST_AFTER_MIDNIGHT]) {
  test(`the busy day works at ${now.toISOString()}`, async () => {
    await withTransaction((db) => rebuildWithScenario(db, now, 'busy-day'));
    const { stations } = await readDepartmentLine(getPool(), 1, now);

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
  });
}

test('test PINs are stored hashed, with a different salt for each person', async () => {
  const { rows } = await getPool().query('SELECT staff_no, pin_hash FROM staff');
  const salts = rows.map((staff) => staff.pin_hash.split(':')[0]);
  assert.equal(new Set(salts).size, rows.length);

  const sharma = rows.find((staff) => staff.staff_no === '1002');
  const [salt, hash] = sharma.pin_hash.split(':');
  assert.equal(scryptSync('100200', salt, 64).toString('hex'), hash);
});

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
