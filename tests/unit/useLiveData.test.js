import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { SWRConfig } from 'swr';
import { useLiveData } from '@/lib/api/useLiveData';

const PATH = '/api/reception/visits?search=Hari';

/** Draws a page that asks for PATH while SWR holds `held`, and returns what the hook gave it. */
function openPage(held) {
  let result;
  function TestPage() {
    result = useLiveData(PATH, { keepOldData: true });
    return null;
  }
  const value = { fallback: { [PATH]: held } };
  renderToString(createElement(SWRConfig, { value }, createElement(TestPage)));
  return result;
}

test('the answer to this question is not old', () => {
  const { data, isOld } = openPage({ path: PATH, answer: ['Hari'] });
  assert.deepEqual(data, ['Hari']);
  assert.equal(isOld, false);
});

test('the answer to an earlier question is marked as old', () => {
  const { data, isOld } = openPage({ path: '/api/reception/visits?search=Laxmi', answer: ['Laxmi'] });
  assert.deepEqual(data, ['Laxmi']);
  assert.equal(isOld, true);
});

test('without any answer yet, nothing is old', () => {
  const { data, isOld } = openPage(undefined);
  assert.equal(data, undefined);
  assert.equal(isOld, false);
});
