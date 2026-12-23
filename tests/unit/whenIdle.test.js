import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { whenIdle } from '@/lib/api/whenIdle';

beforeEach((t) => {
  globalThis.window = new EventTarget();
  t.mock.timers.enable({ apis: ['setTimeout'] });
});
afterEach(() => delete globalThis.window);

test('it works after the wait, once', (t) => {
  const work = t.mock.fn();
  whenIdle(work, 600);
  t.mock.timers.tick(599);
  assert.equal(work.mock.callCount(), 0);
  t.mock.timers.tick(1);
  t.mock.timers.tick(5000);
  assert.equal(work.mock.callCount(), 1);
});

for (const sign of ['keydown', 'input', 'pointerdown', 'click']) {
  test(`it does nothing after a ${sign}, also when that comes late`, (t) => {
    const work = t.mock.fn();
    whenIdle(work, 600);
    t.mock.timers.tick(590);
    window.dispatchEvent(new Event(sign));
    t.mock.timers.tick(5000);
    assert.equal(work.mock.callCount(), 0);
  });
}

test('it can be called off', (t) => {
  const work = t.mock.fn();
  whenIdle(work, 600)();
  t.mock.timers.tick(5000);
  assert.equal(work.mock.callCount(), 0);
});
