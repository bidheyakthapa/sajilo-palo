import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeAfterSample } from '@/components/staff/counter/describeAfterSample';

const TODAY = '2026-12-22';
const LATER = '2026-12-27';

const describe = (days, medicines = []) =>
  describeAfterSample({ name: 'Gita', doctorName: 'Dr. Sharma', today: TODAY, days, medicines });

test('the lab reads where the patient goes, also when one of two reports takes days', () => {
  assert.equal(describe([TODAY]), 'Gita waits here, then goes back to Dr. Sharma.');
  const goesHome = 'Gita can go home and will be told when it is ready.';
  assert.equal(describe([LATER]), goesHome);
  assert.equal(describe([LATER, TODAY]), goesHome);
});

test('medicine comes before going home, whether it is paid or was kept', () => {
  const first = 'The report comes on another day. Gita gets the medicine first, then goes home.';
  assert.equal(describe([LATER], [{ isPaid: true }]), first);
  assert.equal(describe([LATER], [{ isPaid: false }]), first);
});

test('with a report today, only paid medicine is fetched now', () => {
  assert.equal(
    describe([TODAY], [{ isPaid: true }]),
    'Gita gets the medicine while waiting, then goes back to Dr. Sharma.',
  );
  assert.equal(
    describe([TODAY], [{ isPaid: false }]),
    'Gita waits here, then goes back to Dr. Sharma.',
  );
});
