import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeDayOver } from '@/components/staff/doctor/describeDayOver';

const waits = (code, comesBackToday = true) => ({ code, comesBackToday });
const describe = (lineLength, waitingForReport = []) =>
  describeDayOver({ line: Array(lineLength).fill({}), waitingForReport });

test('with nobody waiting, the doctor can go home', () => {
  assert.deepEqual(describe(0), {
    title: 'Your hours are over, and your line is empty.',
    advice: 'You can go home.',
    reportNote: null,
  });
});

test('people who wait with no doctor are counted, and the doctor may call them', () => {
  assert.equal(describe(1).title, 'Your hours are over. 1 person waits with no doctor.');
  assert.equal(describe(3).title, 'Your hours are over. 3 people wait with no doctor.');
  assert.equal(describe(1).advice, 'You can go home, or call them.');
});

test('a report that comes today is named, and one that takes days is not', () => {
  const one = 'If you go home, M6 chooses another doctor or day when the report comes.';
  assert.equal(describe(0, [waits('M6')]).reportNote, one);
  assert.equal(describe(1, [waits('M6'), waits('M9', false)]).reportNote, one);
  assert.equal(describe(0, [waits('M9', false)]).reportNote, null);
  const two = 'If you go home, 2 patients choose another doctor or day when their reports come.';
  assert.equal(describe(0, [waits('M6'), waits('M7')]).reportNote, two);
});
