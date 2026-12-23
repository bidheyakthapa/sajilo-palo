import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeDayOver } from '@/components/staff/doctor/describeDayOver';

const waits = (code, comesBackToday = true) => ({ code, comesBackToday });
const describe = (lineLength, waitingForReport = [], hasOtherDoctor = true) =>
  describeDayOver({ line: Array(lineLength).fill({}), waitingForReport, hasOtherDoctor });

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
  const one = 'When the report of M6 comes, they see another doctor or come another day.';
  assert.equal(describe(0, [waits('M6')]).reportNote, one);
  assert.equal(describe(1, [waits('M6'), waits('M9', false)]).reportNote, one);
  assert.equal(describe(0, [waits('M9', false)]).reportNote, null);
  const two = 'When their reports come, 2 patients see another doctor or come another day.';
  assert.equal(describe(0, [waits('M6'), waits('M7')]).reportNote, two);
});

test('the last doctor reads that the others are asked to come on another day', () => {
  const { title, advice, reportNote } = describe(2, [waits('M6')], false);
  assert.equal(title, 'Your hours are over. 2 people wait with no doctor.');
  assert.equal(
    advice,
    'No other doctor is here, so they are asked to come on another day. You can go home, or call them.',
  );
  assert.equal(reportNote, 'When the report of M6 comes, they come another day.');
  assert.equal(describe(0, [], false).advice, 'You can go home.');
});
