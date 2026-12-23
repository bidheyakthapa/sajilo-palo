import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { getJson, sendForm, sendJson, SIGNED_IN_EVENT, SIGNED_OUT_EVENT } from '@/lib/api/request';

function answerWith(t, answer) {
  return t.mock.method(globalThis, 'fetch', async () => answer());
}

test('a good answer is returned as data', async (t) => {
  answerWith(t, () => Response.json({ code: 'M14' }));
  assert.deepEqual(await getJson('/api/ticket'), { code: 'M14' });
});

test('null is a good answer', async (t) => {
  answerWith(t, () => Response.json(null));
  assert.equal(await getJson('/api/ticket'), null);
});

test('a page sent instead of data is an error, even with status 200', async (t) => {
  answerWith(t, () => new Response('<html></html>'));
  await assert.rejects(getJson('/api/ticket'), { code: 'server_error' });
});

test('data is sent as JSON', async (t) => {
  const fetch = answerWith(t, () => Response.json({ ok: true }));
  await sendJson('POST', '/api/people', { name: 'Sita' });

  const [path, options] = fetch.mock.calls[0].arguments;
  assert.equal(path, '/api/people');
  assert.equal(options.method, 'POST');
  assert.equal(options.body, '{"name":"Sita"}');
});

test('an error from the server keeps its message and field messages', async (t) => {
  const error = { code: 'invalid_input', message: 'Type a name', fields: { name: 'Type a name' } };
  answerWith(t, () => Response.json({ error }, { status: 400 }));
  await assert.rejects(getJson('/api/people'), { status: 400, ...error });
});

const NO_ANSWER = {
  status: 0,
  code: 'no_answer',
  message:
    'No answer came. Check your internet. It may have worked, so look at the screen before you press again.',
};

test('after a lost connection, only reading says that it can be tried again', async (t) => {
  answerWith(t, () => {
    throw new TypeError('fetch failed');
  });
  await assert.rejects(getJson('/api/people'), { code: 'no_connection', message: /No connection/ });
  for (const method of ['POST', 'PATCH', 'DELETE']) {
    await assert.rejects(sendJson(method, '/api/people'), NO_ANSWER);
  }
  await assert.rejects(sendForm('POST', '/api/lab/reports', {}), NO_ANSWER);
});

test('an answer that nobody can read says nothing about what was sent', async (t) => {
  answerWith(t, () => new Response('<html>Bad gateway</html>', { status: 502 }));
  await assert.rejects(sendJson('POST', '/api/people'), NO_ANSWER);
});

/**
 * A real server that takes requests and never finishes its answer. With `breaksOff`, it closes
 * the connection instead of staying silent. Returns its address.
 */
async function startSilentServer(t, { sendsHeaders, breaksOff }) {
  const server = createServer((request, response) => {
    if (sendsHeaders) response.writeHead(200, { 'Content-Type': 'application/json' }).write('{');
    if (breaksOff) setTimeout(() => response.destroy(), 20);
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close() && server.closeAllConnections());
  return `http://127.0.0.1:${server.address().port}`;
}

for (const [what, server] of [
  ['never answers', { sendsHeaders: false }],
  ['stops in the middle of its answer', { sendsHeaders: true }],
  ['breaks off before its answer', { sendsHeaders: false, breaksOff: true }],
  ['breaks off in the middle of its answer', { sendsHeaders: true, breaksOff: true }],
]) {
  test(`after sending to a server that ${what}, nobody says that it failed`, async (t) => {
    const address = await startSilentServer(t, server);
    await assert.rejects(sendJson('POST', address, {}, 200), NO_ANSWER);
  });
}

test('reading without an answer is like a lost connection', async (t) => {
  const address = await startSilentServer(t, { sendsHeaders: false });
  const { timeout } = AbortSignal;
  t.mock.method(AbortSignal, 'timeout', () => timeout.call(AbortSignal, 100));
  await assert.rejects(getJson(address), { code: 'no_connection' });
});

test('reading is given up sooner than sending, and a big file can have more time', async (t) => {
  answerWith(t, () => Response.json({}));
  const timeout = t.mock.method(AbortSignal, 'timeout');
  await getJson('/api/ticket');
  await sendJson('POST', '/api/people');
  await sendJson('POST', '/api/files', {}, 120_000);
  const [read, send, file] = timeout.mock.calls.map((call) => call.arguments[0]);
  assert.deepEqual([read, send, file], [10_000, 35_000, 120_000]);
});

test('an answer that is not JSON gives a readable message', async (t) => {
  answerWith(t, () => new Response('<html>Bad gateway</html>', { status: 502 }));
  await assert.rejects(getJson('/api/people'), { status: 502, message: /Something went wrong/ });
});

/** Collects what request.js announces to the page. */
function listen(t) {
  const announced = [];
  globalThis.dispatchEvent = (event) => announced.push(event.type);
  t.after(() => delete globalThis.dispatchEvent);
  return announced;
}

function refuse(code) {
  return Response.json({ error: { code, message: 'No' } }, { status: 401 });
}

test('only an ended session is announced to the page', async (t) => {
  const announced = listen(t);
  const codes = ['not_allowed', 'not_signed_in'];
  answerWith(t, () => refuse(codes.shift()));

  await assert.rejects(getJson('/api/one'));
  assert.deepEqual(announced, []);
  await assert.rejects(getJson('/api/one'));
  assert.deepEqual(announced, [SIGNED_OUT_EVENT]);
});

test('signing in again is announced once, by a request that was refused before', async (t) => {
  const announced = listen(t);
  let isSignedIn = false;
  answerWith(t, () => (isSignedIn ? Response.json({}) : refuse('not_signed_in')));
  await assert.rejects(getJson('/api/two'));

  isSignedIn = true;
  await getJson('/api/open-to-anyone');
  assert.deepEqual(announced, [SIGNED_OUT_EVENT]);
  await getJson('/api/two');
  await getJson('/api/two');
  assert.deepEqual(announced, [SIGNED_OUT_EVENT, SIGNED_IN_EVENT]);
});
