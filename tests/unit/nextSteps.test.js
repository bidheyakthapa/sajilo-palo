import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeNextSteps, planNextSteps } from '@/lib/nextSteps';

const COUNT = { name: 'Blood count', usualDays: 0 };
const CULTURE = { name: 'Blood culture', usualDays: 5 };
const choose = (choices) => ({ tests: [], hasMedicine: false, sendTo: null, ...choices });

test('the line under the form changes with every choice', () => {
  assert.equal(describeNextSteps(choose({})), 'home');
  assert.equal(describeNextSteps(choose({ hasMedicine: true })), 'pay, then pharmacy');
  const both = choose({ tests: [COUNT], hasMedicine: true });
  assert.equal(describeNextSteps(both), 'pay, then lab, then back to you');
  assert.equal(
    describeNextSteps(choose({ tests: [COUNT, CULTURE] })),
    'pay, then lab. Blood culture takes 5 days, so they come back another day',
  );
  const skin = { name: 'Skin', needsFee: true };
  assert.equal(describeNextSteps(choose({ sendTo: skin })), 'pay, then Skin');
  assert.equal(describeNextSteps(choose({ sendTo: { ...skin, needsFee: false } })), 'Skin');
});

test('medicine waits for a report of today, but not for one that takes days', () => {
  const today = planNextSteps(choose({ tests: [COUNT], hasMedicine: true }));
  assert.deepEqual(today.payFor, ['lab']);
  const slow = planNextSteps(choose({ tests: [COUNT, CULTURE], hasMedicine: true }));
  assert.deepEqual(slow.payFor, ['lab', 'pharmacy']);
  assert.deepEqual(slow.steps, ['payment', 'lab', 'pharmacy', 'home']);
});
