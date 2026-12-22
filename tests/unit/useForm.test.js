import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { z } from 'zod';
import { useForm } from '@/lib/api/useForm';

const schema = z.object({ name: z.string().min(2, 'Type a longer name') });
const event = { preventDefault() {} };

/** Draws a form once and returns what the hook gave it. */
function openForm(options) {
  let form;
  function TestForm() {
    form = useForm({
      schema,
      path: '/api/people',
      startValues: { name: 'Sita' },
      onSuccess() {},
      ...options,
    });
    return null;
  }
  renderToString(createElement(TestForm));
  return form;
}

/** Stands in for the server. Each answer is used once, in order. */
function answerWith(t, ...answers) {
  return t.mock.method(globalThis, 'fetch', async () => answers.shift());
}

const good = () => Response.json({ id: 1 });
const bad = () => Response.json({ error: { code: 'no', message: 'No' } }, { status: 400 });

test('a double click sends the form once', async (t) => {
  const fetch = answerWith(t, good(), good());
  const onSuccess = t.mock.fn();
  const { submit } = openForm({ onSuccess });
  await Promise.all([submit(event), submit(event)]);

  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(onSuccess.mock.calls[0].arguments, [{ id: 1 }, { name: 'Sita' }]);
});

test('after success the form stays locked until the page unlocks it', async (t) => {
  const fetch = answerWith(t, good(), good());
  const { submit, unlock } = openForm();
  await submit(event);
  await submit(event);
  assert.equal(fetch.mock.callCount(), 1);

  unlock();
  await submit(event);
  assert.equal(fetch.mock.callCount(), 2);
});

test('after an error the form can be sent again', async (t) => {
  const fetch = answerWith(t, bad(), good());
  const onError = t.mock.fn();
  const { submit } = openForm({ onError });
  await submit(event);
  await submit(event);

  assert.equal(onError.mock.calls[0].arguments[0].code, 'no');
  assert.equal(fetch.mock.callCount(), 2);
});

test('a mistake found in the page is never sent', async (t) => {
  const fetch = answerWith(t);
  const onError = t.mock.fn();
  await openForm({ startValues: { name: 'S' }, onError }).submit(event);

  assert.equal(onError.mock.calls[0].arguments[0].message, 'Type a longer name');
  assert.equal(fetch.mock.callCount(), 0);
});
