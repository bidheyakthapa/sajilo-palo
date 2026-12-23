import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';

const HARI = { stopId: 1, code: 'M1' };
const KIRAN = { stopId: 2, code: 'M2' };

test('a new patient on the screen ends the doubt, without saying that the button worked', () => {
  assert.equal(describeLostAnswer(HARI, KIRAN), 'M1 is not at your desk any more. This is M2 now.');
  assert.equal(
    describeLostAnswer(HARI, null),
    'M1 is not at your desk any more. Nobody is called now.',
  );
  assert.equal(describeLostAnswer(null, KIRAN), 'M2 is at your desk now.');
});

test('while nothing has changed, nobody can know', () => {
  assert.equal(describeLostAnswer(HARI, { ...HARI }), null);
  assert.equal(describeLostAnswer(null, null), null);
});
