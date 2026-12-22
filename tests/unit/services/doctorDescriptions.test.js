import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeVisitType } from '@/lib/services/doctor/describePatient';
import { describeStatus } from '@/lib/services/queue/describeStatus';
import { isUndoOver } from '@/lib/undoTime';

const TIME = new Date('2026-12-22T11:00:00+05:45').getTime();
const minutes = (count) => new Date(TIME + count * 60_000);

test('the doctor sees why someone came, and their card', () => {
  const walkIn = { kind: 'walk_in', isBack: false, sentFrom: null, cardKind: null };
  assert.equal(describeVisitType(walkIn), 'New patient');
  assert.equal(describeVisitType({ ...walkIn, cardKind: 'senior' }), 'Senior citizen');
  assert.equal(describeVisitType({ ...walkIn, isBack: true }), 'Back with a report');
  assert.equal(describeVisitType({ ...walkIn, sentFrom: 'Medicine' }), 'Sent from Medicine');
  assert.equal(
    describeVisitType({ ...walkIn, kind: 'follow_up', cardKind: 'disability' }),
    'Follow-up, disability card',
  );
  const booking = { ...walkIn, kind: 'booking', appointmentAt: new Date(TIME) };
  assert.equal(describeVisitType(booking), 'Booked for 11:00');
});

test('a pause that runs over is a break', () => {
  assert.equal(describeStatus({ status: 'open', statusUntil: null }, TIME), null);
  const paused = { status: 'paused', statusUntil: minutes(3) };
  assert.equal(describeStatus(paused, TIME), 'paused until 11:03');
  assert.equal(describeStatus({ ...paused, statusUntil: minutes(0) }, TIME), 'on a break');
  assert.equal(
    describeStatus({ status: 'break', statusUntil: minutes(15) }, TIME),
    'on a break until 11:15',
  );
  assert.equal(describeStatus({ status: 'closed', statusUntil: null }, TIME), 'finished for today');
});

test('undo works for 10 seconds, the last one included', () => {
  const saved = new Date(TIME);
  assert.equal(isUndoOver(saved, TIME + 10_000), false);
  assert.equal(isUndoOver(saved, TIME + 10_001), true);
});
