import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasContentOf } from '@/lib/files/fileType';
import { checkInput } from '@/lib/validation/checkInput';
import { giveMedicineSchema } from '@/lib/validation/pharmacy';
import { attachReportSchema, sampleSchema } from '@/lib/validation/report';

const messageOf = (schema, values) => {
  try {
    checkInput(schema, values);
    return null;
  } catch (error) {
    return error.message;
  }
};
const pdf = (size) => new File([new Uint8Array(size)], 'a.pdf', { type: 'application/pdf' });

test('a report needs a result or a file', () => {
  const attach = (values) => messageOf(attachReportSchema, { orderId: 1, ...values });
  for (const result of [' ', '\u200B\u200B', '\u0000']) {
    assert.equal(attach({ result, file: null }), 'Add the result or a file.');
  }
  assert.equal(attach({ result: 'Normal', file: null }), null);
  assert.equal(attach({ result: '', file: pdf(10) }), null);
});

test('a result keeps its lines, and loses the characters that nobody can see', () => {
  const values = { orderId: 1, result: ' Haemoglobin 13\u0000\u200B\nWhite cells 7 ' };
  assert.equal(checkInput(attachReportSchema, values).result, 'Haemoglobin 13\nWhite cells 7');
});

test('a file can be 5 MB and not a byte more', () => {
  const attach = (size) => messageOf(attachReportSchema, { orderId: 1, file: pdf(size) });
  assert.equal(attach(5 * 1024 * 1024), null);
  assert.equal(attach(5 * 1024 * 1024 + 1), 'This file is too big. Choose one of 5 MB or less.');
});

test('the content of a file must fit its type', () => {
  const bytes = new TextEncoder().encode('%PDF-1.7');
  assert.ok(hasContentOf('application/pdf', bytes));
  assert.ok(!hasContentOf('image/png', bytes));
  assert.ok(!hasContentOf('application/pdf', new Uint8Array()));
});

test('each sample needs a real day', () => {
  const sample = (expectedOn) =>
    messageOf(sampleSchema, { stopId: 1, tests: [{ orderId: 1, expectedOn }] });
  assert.equal(sample('2026-12-27'), null);
  assert.equal(sample('2026-02-30'), 'Choose the day when the report is ready.');
});

test('every medicine must be ticked', () => {
  const give = (...ticks) =>
    messageOf(giveMedicineSchema, {
      stopId: 1,
      medicines: ticks.map((isTicked, index) => ({ id: index + 1, isTicked })),
    });
  assert.equal(give(true, true), null);
  assert.equal(give(true, false), 'Tick each medicine you have given.');
});
