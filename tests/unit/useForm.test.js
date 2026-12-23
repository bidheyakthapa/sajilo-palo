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
  const { onSubmit } = openForm({ onSuccess }).formProps;
  await Promise.all([onSubmit(event), onSubmit(event)]);

  assert.equal(fetch.mock.callCount(), 1);
  assert.deepEqual(onSuccess.mock.calls[0].arguments, [{ id: 1 }, { name: 'Sita' }]);
});

test('after success the form stays locked until the page unlocks it', async (t) => {
  const fetch = answerWith(t, good(), good());
  const { formProps, unlock } = openForm();
  const { onSubmit } = formProps;
  await onSubmit(event);
  await onSubmit(event);
  assert.equal(fetch.mock.callCount(), 1);

  unlock();
  await onSubmit(event);
  assert.equal(fetch.mock.callCount(), 2);
});

test('after an error the form can be sent again', async (t) => {
  const fetch = answerWith(t, bad(), good());
  const onError = t.mock.fn();
  const { onSubmit } = openForm({ onError }).formProps;
  await onSubmit(event);
  await onSubmit(event);

  assert.equal(onError.mock.calls[0].arguments[0].code, 'no');
  assert.equal(fetch.mock.callCount(), 2);
});

test('a mistake found in the page is never sent', async (t) => {
  const fetch = answerWith(t);
  const onError = t.mock.fn();
  await openForm({ startValues: { name: 'S' }, onError }).formProps.onSubmit(event);

  assert.equal(onError.mock.calls[0].arguments[0].message, 'Type a longer name');
  assert.equal(fetch.mock.callCount(), 0);
});

test('Enter that is held down does not send the form', (t) => {
  const { onKeyDown } = openForm().formProps;
  function isStopped(details) {
    const preventDefault = t.mock.fn();
    onKeyDown({ key: 'Enter', repeat: true, target: { tagName: 'INPUT' }, preventDefault, ...details });
    return preventDefault.mock.callCount() === 1;
  }

  assert.equal(isStopped({}), true);
  assert.equal(isStopped({ repeat: false }), false);
  assert.equal(isStopped({ key: 'a' }), false);
  assert.equal(isStopped({ target: { tagName: 'TEXTAREA' } }), false);
});

/** Whether a field of the form hears of a letter that is typed now. */
function canType(form) {
  let isHeard = true;
  form.formProps.onChangeCapture({ stopPropagation: () => (isHeard = false) });
  return isHeard;
}

test('nobody can type from the press until the answer, and after an error it works again', async (t) => {
  let answer;
  t.mock.method(globalThis, 'fetch', () => new Promise((resolve) => (answer = resolve)));
  const form = openForm();
  assert.equal(canType(form), true);

  const sending = form.formProps.onSubmit(event);
  assert.equal(canType(form), false);
  answer(bad());
  await sending;
  assert.equal(canType(form), true);
});

test('after success nobody can type until the page unlocks the form', async (t) => {
  answerWith(t, good());
  const form = openForm();
  await form.formProps.onSubmit(event);
  assert.equal(canType(form), false);
  form.unlock();
  assert.equal(canType(form), true);
});

test('before the script runs, the button is off and the browser never sends the form', () => {
  const { isSending, formProps } = openForm(); // drawn as on the server
  assert.equal(isSending, true);
  assert.equal(formProps.method, 'dialog');
  assert.equal(formProps['aria-busy'], false); // but it can be filled in already
});
