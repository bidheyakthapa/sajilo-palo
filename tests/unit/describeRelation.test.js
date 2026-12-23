import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeOwner, describeRelation } from '@/lib/describeRelation';

test('the account holder is "you", and everyone else has a name', () => {
  assert.equal(describeRelation('self'), 'You');
  assert.equal(describeRelation('son'), 'Your son');
  assert.equal(describeOwner({ name: 'Sita Rai', relation: 'self' }), 'Your');
  assert.equal(describeOwner({ name: 'Aarav Rai', relation: 'son' }), "Aarav's");
});
