import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { before, beforeEach, test } from 'node:test';
import { callRoute } from '@/tests/integration/callRoute';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';
import { setUpTestDatabase } from '@/tests/integration/testDatabase';

setUpTestDatabase('admin_access');
beforeEach(() => moveClockTo(0));

const METHODS = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'];
const routes = [];

before(async () => {
  for (const file of globSync('app/api/admin/**/route.js')) {
    const handlers = await import(pathToFileURL(resolve(file)).href);
    for (const method of METHODS.filter((each) => handlers[each])) {
      routes.push({ file, method, route: handlers[method] });
    }
  }
});

test('every admin route refuses everyone who is not an admin', async () => {
  assert.ok(routes.length >= 16, `only ${routes.length} routes were found`);
  const others = [
    [undefined, 401],
    [await patientCookie('9800000001'), 403],
    [await staffCookie('1002'), 403],
    [await staffCookie('2001'), 403],
    [await staffCookie('3001'), 403],
    [await staffCookie('4001'), 403],
    [await staffCookie('5001'), 403],
  ];
  for (const { file, method, route } of routes) {
    for (const [cookie, expected] of others) {
      const body = method === 'GET' ? undefined : {};
      const { status } = await callRoute(route, { cookie, method, body, params: { id: '1' } });
      assert.equal(status, expected, `${method} ${file}`);
    }
  }
});

test('an admin who sends nothing, or nonsense, gets a message and never a crash', async () => {
  const cookie = await staffCookie('9001');
  const bodies = [{}, [], null, 'text', { id: 'x', days: 5, breaks: null, rules: [], tests: {} }];
  for (const { file, method, route } of routes.filter((each) => each.method !== 'GET')) {
    for (const body of bodies) {
      for (const id of ['x', '-1', '99999999999', '0']) {
        const params = { id, leaveId: id };
        const answer = await callRoute(route, { cookie, method, body, params });
        assert.equal(answer.status, 400, `${method} ${file} with ${JSON.stringify(body)}`);
        assert.ok(answer.body.error.message);
      }
    }
  }
});
