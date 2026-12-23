import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeExpected } from '@/components/patient/ticket/describeExpected';

const at = (clock) => new Date(`2026-12-22T${clock}:00+05:45`);

test('the phone shows a range, or now', () => {
  assert.equal(describeExpected({ from: at('11:15'), to: at('11:30') }), '11:15 to 11:30');
  assert.equal(describeExpected({ from: null, to: at('10:50') }), 'Now to 10:50');
  assert.equal(describeExpected({ from: null, to: null }), 'Now');
});
