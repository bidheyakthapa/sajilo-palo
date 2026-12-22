import assert from 'node:assert/strict';
import { test } from 'node:test';
import { z } from 'zod';
import { checkInput } from '@/lib/validation/checkInput';

const schema = z.object({
  name: z.string().trim().min(2, 'Type a longer name').regex(/^S/, 'Start with S'),
  room: z.string('Choose a room'),
});

test('good values come back cleaned', () => {
  assert.deepEqual(checkInput(schema, { name: ' Sita ', room: '2', extra: 1 }), {
    name: 'Sita',
    room: '2',
  });
});

test('each wrong field gets its first message', () => {
  assert.throws(() => checkInput(schema, { name: '' }), {
    status: 400,
    code: 'invalid_input',
    message: 'Type a longer name',
    fields: { name: 'Type a longer name', room: 'Choose a room' },
  });
});
