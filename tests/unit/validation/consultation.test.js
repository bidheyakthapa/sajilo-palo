import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInput } from '@/lib/validation/checkInput';
import { visitSchema } from '@/lib/validation/consultation';

const TIME = '2026-12-29T04:15:00.000Z';
const VISIT = {
  stopId: 1,
  patientSummary: '',
  privateNotes: '',
  testIds: [],
  medicines: [],
  comeBack: 'none',
  followUpAt: null,
  sendToId: null,
};
const readFields = (changes) => {
  try {
    checkInput(visitSchema, { ...VISIT, ...changes });
    return null;
  } catch (error) {
    return error.fields;
  }
};

test('a chosen return visit must have a time, and no other visit may have one', () => {
  assert.equal(readFields({}), null);
  for (const comeBack of ['3 days', '1 week', '2 weeks', 'date', 'booked']) {
    assert.equal(readFields({ comeBack, followUpAt: TIME }), null);
    assert.match(readFields({ comeBack }).followUpAt, /^There is no time for the next visit yet/);
  }
  assert.ok(readFields({ followUpAt: TIME }).followUpAt);
  assert.ok(readFields({ comeBack: 'soon' }).comeBack);
  assert.ok(readFields({ comeBack: undefined }).comeBack);
});

test('medicine needs a time of day, and tests cannot go with a transfer', () => {
  const dose = { medicineId: 1, morning: false, day: false, night: false, days: 3 };
  assert.deepEqual(readFields({ medicines: [dose] }), {
    'medicines.0': 'Choose morning, day or night.',
  });
  assert.equal(readFields({ medicines: [{ ...dose, night: true }] }), null);
  assert.ok(readFields({ testIds: [1], sendToId: 2 }).sendToId);
});
