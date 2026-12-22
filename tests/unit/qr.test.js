import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import { hasFreshScan, makeScanCookie } from '@/lib/auth/scanCookie';
import { findQrProblem, makeCheckInCode } from '@/lib/qr';

before(() => {
  process.env.CHECK_IN_SECRET = 'only for tests';
});

const at = (clock) => new Date(`2026-12-22T${clock}:00+05:45`);

test('a code has 10 characters, and the next one comes at quarter past or quarter to', () => {
  const { code, changesAt } = makeCheckInCode(at('11:10'));
  assert.match(code, /^[0-9a-f]{10}$/);
  assert.deepEqual(changesAt, at('11:15'));
  assert.deepEqual(makeCheckInCode(at('11:15')).changesAt, at('11:45'));
});

test('a code stays the same for 30 minutes and then changes', () => {
  const { code } = makeCheckInCode(at('10:45'));
  assert.equal(makeCheckInCode(at('11:14')).code, code);
  assert.notEqual(makeCheckInCode(at('11:15')).code, code);
});

test('the current code and the one before it work, and older ones are too old', () => {
  const { code } = makeCheckInCode(at('11:10'));
  assert.equal(findQrProblem(code, at('11:14')), null);
  assert.equal(findQrProblem(code, at('11:44')), null);
  assert.equal(findQrProblem(code, at('11:45')), 'code_too_old');
});

test('a code from later, a changed code or no code is not right', () => {
  const now = at('11:10');
  const { code } = makeCheckInCode(now);
  const changed = (code[0] === 'a' ? 'b' : 'a') + code.slice(1);
  for (const wrong of [
    changed,
    '',
    undefined,
    code.toUpperCase() + 'x',
    makeCheckInCode(at('11:20')).code,
  ]) {
    assert.equal(findQrProblem(wrong, now), 'wrong_code');
  }
});

test('another hospital with another secret has other codes', () => {
  const { code } = makeCheckInCode(at('11:10'));
  process.env.CHECK_IN_SECRET = 'another';
  assert.notEqual(makeCheckInCode(at('11:10')).code, code);
  process.env.CHECK_IN_SECRET = 'only for tests';
});

function requestWith(cookie) {
  return new Request('http://test', { headers: { cookie } });
}

test('a scan counts for 15 minutes', () => {
  const cookie = makeScanCookie(at('11:00')).split(';')[0];
  assert.equal(hasFreshScan(requestWith(cookie), at('11:14')), true);
  assert.equal(hasFreshScan(requestWith(cookie), at('11:15')), false);
});

test('a scan cookie that someone wrote or changed does not count', () => {
  const [value] = makeScanCookie(at('11:00')).split(';');
  const signature = value.split('.')[1];
  const later = at('12:00').getTime();
  for (const cookie of [
    'theme=dark',
    'scan=',
    `scan=${later}`,
    `scan=${later}.`,
    `scan=${later}.${signature}`,
  ]) {
    assert.equal(hasFreshScan(requestWith(cookie), at('11:01')), false);
  }
});
