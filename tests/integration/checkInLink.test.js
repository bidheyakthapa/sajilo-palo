import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { GET as readCode } from '@/app/api/screen/check-in-code/route';
import { GET as openLink } from '@/app/check-in/[code]/route';
import { makeCheckInCode } from '@/lib/qr';
import { now } from '@/lib/time/clock';
import { callRoute } from '@/tests/integration/callRoute';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('check_in_link');
beforeEach(() => moveClockTo(0));

async function open(code) {
  const { status, headers } = await openLink(new Request('http://test'), {
    params: Promise.resolve({ code }),
  });
  return { status, goesTo: headers.get('Location'), cookie: headers.get('Set-Cookie') };
}

test('a good link remembers the scan and opens "Take a number"', async () => {
  const { status, goesTo, cookie } = await open(makeCheckInCode(now()).code);
  assert.deepEqual([status, goesTo], [303, '/patient/join']);
  assert.match(cookie, /^scan=\d+\.[0-9a-f]{64}; Max-Age=900; Path=\/; HttpOnly; SameSite=Lax$/);
});

test('an old link and a changed link remember nothing and say what is wrong', async () => {
  const { code } = makeCheckInCode(now());
  assert.deepEqual(await open('0123456789'), {
    status: 303,
    goesTo: '/check-in/not-accepted?problem=wrong_code',
    cookie: null,
  });
  moveClockTo(65);
  assert.equal((await open(code)).goesTo, '/check-in/not-accepted?problem=code_too_old');
});

test('only reception and the admin can see the code', async () => {
  for (const staffNo of ['2001', '9001']) {
    const cookie = await staffCookie(staffNo);
    moveClockTo(0); // the code changes 4 minutes later
    const { body } = await callRoute(readCode, { cookie });
    assert.match(body.picture, /^data:image\/png;base64,/);
    assert.equal(body.changesAt, '2026-12-22T05:00:00.000Z'); // 10:45 in Nepal
  }
  assert.equal((await callRoute(readCode)).status, 401);
  assert.equal(
    (await callRoute(readCode, { cookie: await patientCookie('9800000001') })).status,
    403,
  );
  assert.equal((await callRoute(readCode, { cookie: await staffCookie('3001') })).status, 403);
});
