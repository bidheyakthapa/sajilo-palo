import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  describeAmount,
  describeDose,
  describeWhen,
} from '@/lib/services/pharmacy/describeMedicine';

const IBUPROFEN = {
  unit: 'tablet',
  howToTake: 'after food',
  morning: true,
  day: true,
  night: true,
  days: 3,
};
const MOUTHWASH = { ...IBUPROFEN, unit: 'bottle', howToTake: 'without swallowing', day: false };

const describe = (medicine) => [
  describeAmount(medicine),
  describeWhen(medicine),
  describeDose(medicine),
];

test('tablets are counted for every time of every day', () => {
  assert.deepEqual(describe(IBUPROFEN), [
    '9 tablets',
    'Morning, day and night, after food, for 3 days',
    '1 tablet after food, for 3 days',
  ]);
});

test('one bottle is enough for all the days', () => {
  assert.deepEqual(describe(MOUTHWASH), [
    '1 bottle',
    'Morning and night, without swallowing, for 3 days',
    'Without swallowing, for 3 days',
  ]);
});

test('a medicine needs no note, and one is not many', () => {
  const single = { ...IBUPROFEN, howToTake: '', morning: false, day: false, days: 1 };
  assert.deepEqual(describe(single), ['1 tablet', 'Night, for 1 day', '1 tablet, for 1 day']);
  assert.equal(describeDose({ ...single, unit: 'bottle' }), 'For 1 day');
});
