import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInput } from '@/lib/validation/checkInput';
import { ticketSchema } from '@/lib/validation/checkIn';
import { addPatientSchema, searchSchema } from '@/lib/validation/reception';

const KAMALA = {
  name: 'Kamala Rai',
  age: '55',
  sex: 'female',
  phone: '',
  departmentId: 1,
  hasCard: false,
};

function messagesFor(schema, values) {
  try {
    checkInput(schema, values);
  } catch (error) {
    return error.fields;
  }
  return null;
}

test('a phone is not needed, but a wrong one is refused', () => {
  assert.equal(checkInput(addPatientSchema, KAMALA).phone, '');
  assert.equal(
    checkInput(addPatientSchema, { ...KAMALA, phone: ' 9811111111 ' }).phone,
    '9811111111',
  );
  const message = 'Type the 10-digit phone number, or leave it empty.';
  assert.deepEqual(messagesFor(addPatientSchema, { ...KAMALA, phone: '98111' }), {
    phone: message,
  });
});

test('a new patient needs a department', () => {
  const wrong = { ...KAMALA, departmentId: null };
  assert.deepEqual(messagesFor(addPatientSchema, wrong), { departmentId: 'Choose a department.' });
});

test('an id in the address becomes a number, and one that no row can have is refused', () => {
  assert.equal(checkInput(ticketSchema, { id: '14' }).id, 14);
  for (const id of ['x', '0', '-1', '1.5', '99999999999']) {
    assert.deepEqual(messagesFor(ticketSchema, { id }), { id: 'We could not find this ticket.' });
  }
});

test('a search is cleaned, and an empty one is allowed', () => {
  const search = (text) => checkInput(searchSchema, { search: text }).search;
  assert.equal(search(' Hari\u0000  Shrestha\u200B '), 'Hari Shrestha');
  assert.equal(search('\u0000'), '');
  assert.equal(search(undefined), '');
});
