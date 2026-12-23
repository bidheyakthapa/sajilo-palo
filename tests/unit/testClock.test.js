import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { POST } from '@/app/api/test/clock/route';
import { formatTime, now } from '@/lib/time/clock';

const SETTINGS = [
  'ALLOW_TEST_CLOCK',
  'NODE_ENV',
  'DEMO_CLOCK_OFFSET_MINUTES',
  'DEMO_CLOCK_SPEED',
  'DEMO_CLOCK_STARTED_AT',
];

afterEach(() => {
  for (const name of SETTINGS) delete process.env[name];
});

function setTime(time, speed) {
  const body = JSON.stringify({ time, speed });
  return POST(new Request('http://test/api/test/clock', { method: 'POST', body }));
}

async function assertRefused() {
  const response = await setTime('2026-12-22T11:00:00+05:45');
  assert.equal(response.status, 404);
  assert.ok(Math.abs(now() - Date.now()) < 1000, 'the clock must not move');
}

test('the clock can be set when the setting is on', async () => {
  process.env.ALLOW_TEST_CLOCK = 'true';
  assert.equal((await setTime('2026-12-22T11:00:00+05:45')).status, 200);
  assert.equal(formatTime(now()), '11:00');
});

test('the clock can be set again while time is passing fast', async () => {
  process.env.ALLOW_TEST_CLOCK = 'true';
  process.env.DEMO_CLOCK_SPEED = '10';
  process.env.DEMO_CLOCK_STARTED_AT = '2026-01-01T00:00:00Z';
  await setTime('2026-12-22T11:00:00+05:45');
  assert.equal(formatTime(now()), '11:00');
});

test('the demo can also choose how fast time passes, and stop it', async () => {
  process.env.ALLOW_TEST_CLOCK = 'true';
  await setTime('2026-12-22T11:00:00+05:45', 0);
  await new Promise((resolve) => setTimeout(resolve, 20));
  assert.equal(now().toISOString(), '2026-12-22T05:15:00.000Z');
  await setTime('2026-12-22T11:00:00+05:45', 30);
  assert.equal(process.env.DEMO_CLOCK_SPEED, '30');
  assert.equal((await setTime('2026-12-22T11:00:00+05:45', -1)).status, 400);
});

test('the route does not exist without the setting', async () => {
  await assertRefused();
  process.env.ALLOW_TEST_CLOCK = 'yes';
  await assertRefused();
});

test('the route does not exist in production, even with the setting on', async () => {
  process.env.ALLOW_TEST_CLOCK = 'true';
  process.env.NODE_ENV = 'production';
  await assertRefused();
});

test('a time that makes no sense is refused', async () => {
  process.env.ALLOW_TEST_CLOCK = 'true';
  assert.equal((await setTime('tomorrow')).status, 400);
});
