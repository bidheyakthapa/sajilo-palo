import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';

const HARI = { stopId: 1, code: 'M1' };
const KIRAN = { stopId: 2, code: 'M2' };

test('a new patient on the screen shows that the button worked for the one before', () => {
  assert.equal(describeLostAnswer(HARI, KIRAN), 'It worked for M1. This is M2 now.');
  assert.equal(describeLostAnswer(HARI, null), 'It worked for M1. Nobody is called now.');
  assert.equal(describeLostAnswer(null, KIRAN), 'It worked. M2 is called.');
});

test('while nothing has changed, nobody can know', () => {
  assert.equal(describeLostAnswer(HARI, { ...HARI }), null);
  assert.equal(describeLostAnswer(null, null), null);
});
