import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findTypedEarly } from '@/lib/api/findTypedEarly';

const formWith = (...fields) => ({ querySelectorAll: () => fields });

test('it finds only what differs from the start', () => {
  const form = formWith({ name: 'staffNo', value: '1002' }, { name: 'pin', value: '' });
  assert.deepEqual(findTypedEarly(form, { staffNo: '', pin: '' }), { staffNo: '1002' });
});

test('a field that the form does not know, or that holds no text, is left alone', () => {
  const form = formWith({ name: 'other', value: 'x' }, { name: 'days', value: '5' });
  assert.deepEqual(findTypedEarly(form, { days: 3 }), {});
});

test('without a form there is nothing', () => {
  assert.deepEqual(findTypedEarly(null, { staffNo: '' }), {});
});
