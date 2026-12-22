import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listFreeTimes } from '@/lib/algorithms/freeTimes';
import { MINUTE } from '@/lib/algorithms/rules';

const at = (minutes) => minutes * MINUTE;
const DAY = { startsAt: 0, endsAt: at(60), slotMinutes: 15, dailyLimit: 10, breaks: [], taken: [] };
const list = (day) => listFreeTimes({ ...DAY, ...day }).map((time) => time / MINUTE);

test('a free day is cut into equal parts that end in time', () => {
  assert.deepEqual(list({}), [0, 15, 30, 45]);
  assert.deepEqual(list({ endsAt: at(59) }), [0, 15, 30]);
});

test('taken times and breaks are left out, also when they only overlap', () => {
  assert.deepEqual(list({ taken: [at(15)] }), [0, 30, 45]);
  assert.deepEqual(list({ taken: [at(20)] }), [0, 45]);
  assert.deepEqual(list({ breaks: [{ startsAt: at(40), endsAt: at(46) }] }), [0, 15]);
});

test('a day at its limit has no free time', () => {
  assert.deepEqual(list({ taken: [0, at(15)], dailyLimit: 2 }), []);
});
