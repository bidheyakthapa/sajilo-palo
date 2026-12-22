import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { findByName } from '../../db/seed/rows.js';
import { callStop } from '../../db/seed/tickets.js';
import { lockDepartments } from '../../lib/db/lockDepartments.js';
import { getPool } from '../../lib/db/pool.js';
import { withTransaction } from '../../lib/db/transaction.js';
import { findOpenStops, moveStop } from '../../lib/repositories/stops.js';
import { NOW, setUpTestDatabase } from './testDatabase.js';

setUpTestDatabase('lock', 'least-work');

async function findId(table, name) {
  return (await findByName(getPool(), table, name)).id;
}

/** A small "call next". It takes whoever joined first, because order is not tested here. */
function callAnyone(departmentId, stationId) {
  return withTransaction(async (db) => {
    await lockDepartments(db, [departmentId]);
    const stops = await findOpenStops(db, departmentId);
    if (stops.some((stop) => stop.stationId === stationId && stop.status !== 'waiting')) return null;

    const next = stops.find((stop) => stop.status === 'waiting');
    if (!next) return null;
    await moveStop(db, next.id, stationId);
    await callStop(db, next.id, { calledAt: NOW });
    return next.id;
  });
}

test('a second connection waits until the first one lets go', async () => {
  const medicine = await findId('departments', 'Medicine');
  const order = [];

  const first = withTransaction(async (db) => {
    await lockDepartments(db, [medicine]);
    order.push('first has it');
    await wait(200);
    order.push('first lets go');
  });
  await wait(50);
  const second = withTransaction(async (db) => {
    await lockDepartments(db, [medicine]);
    order.push('second has it');
  });

  await Promise.all([first, second]);
  assert.deepEqual(order, ['first has it', 'first lets go', 'second has it']);
});

test('another department does not have to wait', async () => {
  const medicine = await findId('departments', 'Medicine');
  const dental = await findId('departments', 'Dental');

  await withTransaction(async (db) => {
    await lockDepartments(db, [medicine]);
    await withTransaction((other) => lockDepartments(other, [dental]));
  });
});

test('asking for the same two departments in a different order never gets stuck', async () => {
  const medicine = await findId('departments', 'Medicine');
  const payment = await findId('departments', 'Payment');
  const lockBoth = (ids) => withTransaction((db) => lockDepartments(db, ids));

  const attempts = Array.from({ length: 20 }, (_, index) =>
    lockBoth(index % 2 ? [medicine, payment] : [payment, medicine]),
  );
  await Promise.all(attempts);
});

test('20 calls at once never call one patient twice', async () => {
  const medicine = await findId('departments', 'Medicine');
  await getPool().query(
    `UPDATE stops SET status = 'done' WHERE department_id = $1 AND status = 'serving'`,
    [medicine],
  );
  const doctors = await Promise.all(
    ['Dr. Karki', 'Dr. Sharma', 'Dr. Thapa'].map((name) => findId('stations', name)),
  );

  const calls = Array.from({ length: 20 }, (_, index) => callAnyone(medicine, doctors[index % 3]));
  const called = (await Promise.all(calls)).filter((stopId) => stopId !== null);

  assert.equal(called.length, 3, 'each doctor gets one patient');
  assert.equal(new Set(called).size, 3, 'and they are three different patients');
});

test('a failed action leaves nothing behind', async () => {
  const count = async () => (await getPool().query('SELECT count(*) FROM settings')).rows[0].count;
  const before = await count();
  const action = withTransaction(async (db) => {
    await db.query('DELETE FROM settings');
    throw new Error('stopped half way');
  });
  await assert.rejects(action, /stopped half way/);
  assert.equal(await count(), before);
});
