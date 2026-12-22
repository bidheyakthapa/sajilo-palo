import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPin, hashPin } from '@/lib/auth/pin';

test('only the right PIN matches its hash', async () => {
  const pinHash = await hashPin('482913');
  assert.equal(await checkPin('482913', pinHash), true);
  assert.equal(await checkPin('482914', pinHash), false);
  assert.equal(await checkPin('', pinHash), false);
});

test('the same PIN gives a different hash each time, and never the PIN itself', async () => {
  const first = await hashPin('482913');
  const second = await hashPin('482913');
  assert.notEqual(first, second);
  assert.doesNotMatch(first, /482913/);
});
