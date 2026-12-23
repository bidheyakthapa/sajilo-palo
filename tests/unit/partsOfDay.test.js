import assert from 'node:assert/strict';
import { test } from 'node:test';
import { splitDay } from '@/lib/time/partsOfDay';

const at = (clock) => new Date(`2026-12-23T${clock}:00+05:45`).toISOString();

test('the afternoon begins at 12:00 in Nepal', () => {
  assert.deepEqual(splitDay([at('10:00'), at('11:45'), at('12:00'), at('16:45')]), [
    { name: 'Morning', times: [at('10:00'), at('11:45')] },
    { name: 'Afternoon', times: [at('12:00'), at('16:45')] },
  ]);
});

test('a part without a free time is left out', () => {
  assert.deepEqual(splitDay([at('13:30')]), [{ name: 'Afternoon', times: [at('13:30')] }]);
});
