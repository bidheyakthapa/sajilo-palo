import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '@/lib/api/ApiError';
import { canTryAgain } from '@/lib/api/canTryAgain';

const errorWith = (status) => new ApiError(status, 'any', 'Any message');

test('trying again helps after a lost connection or a broken server', () => {
  assert.ok(canTryAgain(errorWith(0)));
  assert.ok(canTryAgain(errorWith(500)));
});

test('it does not help for a visit that is not there, or an address that makes no sense', () => {
  assert.ok(!canTryAgain(errorWith(404)));
  assert.ok(!canTryAgain(errorWith(400)));
});
