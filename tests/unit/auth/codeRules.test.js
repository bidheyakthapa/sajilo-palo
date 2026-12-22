import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findCodeProblem, makeCode } from '@/lib/auth/codeRules';

const NOW = new Date('2026-12-22T10:41:00+05:45');
const LATER = new Date('2026-12-22T10:46:00+05:45');
const saved = { code: '4829', expiresAt: LATER, tries: 0 };

test('a code always has 4 digits', () => {
  for (let count = 0; count < 200; count += 1) assert.match(makeCode(), /^\d{4}$/);
});

test('the right code has no problem', () => {
  assert.equal(findCodeProblem(saved, '4829', NOW), null);
});

test('a wrong code says so', () => {
  assert.equal(findCodeProblem(saved, '1111', NOW), 'wrong_code');
});

test('the right code is too old after exactly 5 minutes', () => {
  assert.equal(findCodeProblem(saved, '4829', new Date(LATER - 1)), null);
  assert.equal(findCodeProblem(saved, '4829', LATER), 'code_too_old');
});

test('a phone with no code is treated like an old code', () => {
  assert.equal(findCodeProblem(null, '4829', NOW), 'code_too_old');
});

test('the fifth try may still be right', () => {
  assert.equal(findCodeProblem({ ...saved, tries: 4 }, '4829', NOW), null);
});

test('after 5 wrong tries even the right code is refused', () => {
  assert.equal(findCodeProblem({ ...saved, tries: 4 }, '1111', NOW), 'too_many_tries');
  assert.equal(findCodeProblem({ ...saved, tries: 5 }, '4829', NOW), 'too_many_tries');
});
