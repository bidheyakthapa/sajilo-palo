import assert from 'node:assert/strict';
import { test } from 'node:test';
import { holdForm } from '@/lib/api/holdForm';

/** Sends an event through the form and says what was stopped. */
function send(handler, isHeld, details = {}) {
  const event = {
    ...details,
    isCancelled: false,
    isHidden: false,
    preventDefault() {
      this.isCancelled = true;
    },
    stopPropagation() {
      this.isHidden = true;
    },
  };
  holdForm(() => isHeld)[handler](event);
  return { isCancelled: event.isCancelled, isHidden: event.isHidden };
}

const NOTHING = { isCancelled: false, isHidden: false };

test('a form that is not being sent works as always', () => {
  for (const handler of Object.keys(holdForm(() => false))) {
    assert.deepEqual(send(handler, false, { key: 'a' }), NOTHING, handler);
  }
});

test('while it is sent, no field or button hears of a click, a drop or a change', () => {
  assert.deepEqual(send('onClickCapture', true), { isCancelled: true, isHidden: true });
  assert.deepEqual(send('onDropCapture', true), { isCancelled: true, isHidden: true });
  assert.equal(send('onChangeCapture', true).isHidden, true);
});

test('a click elsewhere in the form does not take the keyboard focus away', () => {
  assert.equal(send('onMouseDownCapture', true).isCancelled, true);
});

test('letters and Enter do nothing, but leaving the form and shortcuts still work', () => {
  const isStopped = (key) => send('onKeyDownCapture', true, key).isCancelled;
  for (const key of ['a', 'क', 'Enter', ' ', 'Backspace', 'ArrowDown']) {
    assert.equal(isStopped({ key }), true, key);
  }
  for (const key of ['Tab', 'Escape', 'F5']) assert.equal(isStopped({ key }), false, key);
  assert.equal(isStopped({ key: 'c', ctrlKey: true }), false);
  assert.equal(isStopped({ key: 'Enter', metaKey: true }), false);
});
