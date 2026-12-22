import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { z } from 'zod';
import { ApiError } from '@/lib/api/ApiError';
import { ANYONE, apiRoute, checkRole } from '@/lib/api/route';

const schema = z.object({
  id: z.coerce.number('The number is missing'),
  name: z.string('Type a name').min(2, 'Type a longer name'),
});
const returnInput = apiRoute({ roles: ANYONE, schema, handler: ({ input }) => input });

function post(body) {
  return new Request('http://test/api/people/14', { method: 'POST', body });
}

function addressWith(params) {
  return { params: Promise.resolve(params) };
}

async function read(response) {
  return { status: response.status, body: await response.json() };
}

test('a route must say who may use it', () => {
  assert.throws(() => apiRoute({ handler: () => {} }), /which roles/);
});

test('someone who is not signed in is refused before the handler runs', async () => {
  const handler = mock.fn();
  const route = apiRoute({ roles: ['doctor'], handler });
  const { status, body } = await read(await route(post('{}')));

  assert.equal(status, 401);
  assert.deepEqual(body, { error: { code: 'not_signed_in', message: 'Please sign in first.' } });
  assert.equal(handler.mock.callCount(), 0);
});

test('only the listed roles are allowed', () => {
  assert.doesNotThrow(() => checkRole({ role: 'doctor' }, ['doctor', 'admin']));
  assert.throws(() => checkRole({ role: 'patient' }, ['doctor']), { status: 403 });
});

test('the body and the address are checked together', async () => {
  const response = await returnInput(post('{"name":"Sita","extra":1}'), addressWith({ id: '14' }));
  assert.deepEqual(await read(response), { status: 200, body: { id: 14, name: 'Sita' } });
});

test('a value in the body cannot replace the one in the address', async () => {
  const response = await returnInput(post('{"name":"Sita","id":99}'), addressWith({ id: '14' }));
  assert.equal((await response.json()).id, 14);
});

test('a GET request is read from the address', async () => {
  const response = await returnInput(new Request('http://test/api/people?id=3&name=Hari'));
  assert.deepEqual(await response.json(), { id: 3, name: 'Hari' });
});

test('wrong input gives one message for each field', async () => {
  const { status, body } = await read(await returnInput(post('{"name":"S"}')));
  assert.equal(status, 400);
  assert.deepEqual(body.error, {
    code: 'invalid_input',
    message: 'The number is missing',
    fields: { id: 'The number is missing', name: 'Type a longer name' },
  });
});

test('a rule about the whole form gives a message and no fields', async () => {
  const wholeForm = z
    .object({ from: z.number(), to: z.number() })
    .refine(({ from, to }) => from < to, 'The end must come after the start');
  const route = apiRoute({ roles: ANYONE, schema: wholeForm, handler: () => {} });
  const { status, body } = await read(await route(post('{"from":5,"to":3}')));

  assert.equal(status, 400);
  assert.deepEqual(body.error, {
    code: 'invalid_input',
    message: 'The end must come after the start',
  });
});

test('a body that is not JSON gets a readable message', async () => {
  const { status, body } = await read(await returnInput(post('{oops')));
  assert.equal(status, 400);
  assert.match(body.error.message, /could not read/);
});

test('an ApiError reaches the person as it is', async () => {
  const handler = () => {
    throw new ApiError(409, 'already_called', 'Another doctor has called this patient.');
  };
  const { status, body } = await read(await apiRoute({ roles: ANYONE, handler })(post('')));
  assert.equal(status, 409);
  assert.equal(body.error.message, 'Another doctor has called this patient.');
});

test('an unexpected error is logged and its details stay private', async (t) => {
  const log = t.mock.method(console, 'error', () => {});
  const handler = () => {
    throw new Error('password=secret');
  };
  const { status, body } = await read(await apiRoute({ roles: ANYONE, handler })(post('')));

  assert.equal(status, 500);
  assert.equal(body.error.code, 'server_error');
  assert.doesNotMatch(JSON.stringify(body), /secret/);
  assert.equal(log.mock.callCount(), 1);
});

test('a handler that finds nothing sends null', async () => {
  const response = await apiRoute({ roles: ANYONE, handler: () => null })(post(''));
  assert.deepEqual(await read(response), { status: 200, body: null });
});

test('a handler that returns nothing still answers', async () => {
  const response = await apiRoute({ roles: ANYONE, handler: () => {} })(post(''));
  assert.deepEqual(await read(response), { status: 200, body: { ok: true } });
});

test('a handler can send a finished response', async () => {
  const handler = () => Response.json({ ok: true }, { headers: { 'Set-Cookie': 'a=1' } });
  const response = await apiRoute({ roles: ANYONE, handler })(post(''));
  assert.equal(response.headers.get('Set-Cookie'), 'a=1');
});
