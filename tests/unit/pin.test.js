import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkPin, hashPin } from '@/lib/auth/pin';

test('only the right PIN matches its hash', async () => {
  const pinHash = await hashPin('482913');
  assert.equal(await checkPin('482913', pinHash), true);
  assert.equal(await checkPin('482914', pinHash), false);
  assert.equal(await checkPin('', pinHash), false);
});

test('a broken saved value never matches, and is not an error', async () => {
  const [salt, hash] = (await hashPin('482913')).split(':');
  const broken = ['', salt, `${salt}:`, `${salt}:${hash.slice(2)}`, `${salt}:${hash}00`, `${salt}:zz`];
  for (const pinHash of broken) {
    assert.equal(await checkPin('482913', pinHash), false);
  }
});

test('the same PIN gives a different hash each time, and never the PIN itself', async () => {
  const first = await hashPin('482913');
  const second = await hashPin('482913');
  assert.notEqual(first, second);
  assert.doesNotMatch(first, /482913/);
});
