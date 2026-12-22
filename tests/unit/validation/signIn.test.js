import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  codeSchema,
  deskSchema,
  newPatientSchema,
  phoneSchema,
  staffSignInSchema,
} from '@/lib/validation/signIn';

const NEW_PATIENT = { phone: '9811111111', code: '1234', name: 'Kiran Rai', age: '30', sex: 'other' };

function messagesFor(schema, values) {
  const { success, error } = schema.safeParse(values);
  return success ? [] : error.issues.map((issue) => issue.message);
}

test('a phone number has exactly 10 digits', () => {
  assert.deepEqual(messagesFor(phoneSchema, { phone: ' 9800000001 ' }), []);
  for (const phone of ['98123', '98000000011', '98000abcde', '', undefined, 9800000001]) {
    assert.deepEqual(messagesFor(phoneSchema, { phone }), ['Type your 10-digit phone number.']);
  }
});

test('a code has exactly 4 digits', () => {
  assert.deepEqual(messagesFor(codeSchema, { phone: '9800000001', code: '0042' }), []);
  for (const code of ['123', '12345', '12a4', undefined]) {
    assert.deepEqual(messagesFor(codeSchema, { phone: '9800000001', code }), [
      'Type the 4-digit code.',
    ]);
  }
});

test('the age is turned into a number', () => {
  assert.equal(newPatientSchema.parse(NEW_PATIENT).age, 30);
  assert.equal(newPatientSchema.parse({ ...NEW_PATIENT, age: 0 }).age, 0);
});

test('an age that is empty, not a number or too high is refused', () => {
  const objectWithoutText = { toString: null };
  for (const age of ['', ' ', 'ten', '-4', '3.5', undefined, null, {}, objectWithoutText]) {
    assert.deepEqual(messagesFor(newPatientSchema, { ...NEW_PATIENT, age }), ['Type the age.']);
  }
  assert.deepEqual(messagesFor(newPatientSchema, { ...NEW_PATIENT, age: '121' }), [
    'Check the age. It is too high.',
  ]);
});

test('a name can be in Nepali or English', () => {
  // The second name needs an invisible joiner to be spelled right, so it must be kept.
  for (const name of ['सीता राई', 'गर्\u200Dयो राई', "Dil Maya O'Brien", 'Ram 2']) {
    assert.equal(newPatientSchema.parse({ ...NEW_PATIENT, name }).name, name);
  }
});

test('a name without letters is refused', () => {
  for (const name of ['12345', '!!', '- -', '\u200D\u200D']) {
    assert.deepEqual(messagesFor(newPatientSchema, { ...NEW_PATIENT, name }), [
      'Use letters in the name.',
    ]);
  }
});

test('a name that is empty, invisible or huge is refused', () => {
  for (const name of ['', '  ', '\u200B\u200B\u200B', '\u3164\u3164', undefined, {}]) {
    assert.equal(messagesFor(newPatientSchema, { ...NEW_PATIENT, name })[0], 'Type the full name.');
  }
  assert.deepEqual(messagesFor(newPatientSchema, { ...NEW_PATIENT, name: 'x'.repeat(81) }), [
    'This name is too long.',
  ]);
});

test('invisible characters and extra spaces are cleaned out of a name', () => {
  const name = ' Si\u200Bta\u0000 \u202E \n Rai\uFE0F ';
  assert.equal(newPatientSchema.parse({ ...NEW_PATIENT, name }).name, 'Sita Rai');
});

test('only the listed answers for sex are accepted', () => {
  for (const sex of ['', 'F', undefined]) {
    assert.deepEqual(messagesFor(newPatientSchema, { ...NEW_PATIENT, sex }), [
      'Choose female, male or other.',
    ]);
  }
});

test('a staff number has 4 digits and a PIN has 6', () => {
  assert.deepEqual(messagesFor(staffSignInSchema, { staffNo: '1002', pin: '100200' }), []);
  assert.deepEqual(messagesFor(staffSignInSchema, { staffNo: '12', pin: '1234' }), [
    'Type your 4-digit staff number.',
    'Type your 6-digit PIN.',
  ]);
});

test('a desk is chosen by its number', () => {
  assert.deepEqual(messagesFor(deskSchema, { stationId: 3 }), []);
  for (const stationId of ['3', 1.5, undefined]) {
    assert.deepEqual(messagesFor(deskSchema, { stationId }), ['Choose a desk.']);
  }
});
