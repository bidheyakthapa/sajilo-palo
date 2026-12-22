import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInput } from '@/lib/validation/checkInput';
import { familyMemberSchema } from '@/lib/validation/family';

const makePerson = (details) => ({
  name: 'Maya Rai',
  age: '17',
  sex: 'female',
  relation: 'sister',
  hasAgreed: false,
  ...details,
});

/** The message beside each wrong field. */
function findProblems(details) {
  try {
    checkInput(familyMemberSchema, makePerson(details));
    return null;
  } catch (error) {
    return error.fields;
  }
}

test('a child needs no agreement, and an adult does', () => {
  const message = 'An adult must agree before you add them.';
  assert.equal(findProblems(), null);
  assert.deepEqual(findProblems({ age: '18' }), { hasAgreed: message });
  assert.equal(findProblems({ age: '18', hasAgreed: true }), null);
});

test('every missing answer has its own message', () => {
  assert.deepEqual(findProblems({ name: '', age: '', sex: '', relation: '' }), {
    name: 'Type the full name.',
    age: 'Type the age.',
    sex: 'Choose female, male or other.',
    relation: 'Choose who this person is to you.',
  });
});

test('the agreement shows together with the other missing answers', () => {
  const problems = findProblems({ age: '40', name: '', relation: '' });
  assert.deepEqual(Object.keys(problems).sort(), ['hasAgreed', 'name', 'relation']);
});

test('nobody can add a second account holder', () => {
  assert.ok(findProblems({ relation: 'self' }).relation);
});
