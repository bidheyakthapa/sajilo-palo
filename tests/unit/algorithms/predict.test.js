import assert from 'node:assert/strict';
import { test } from 'node:test';
import { predictVisitMinutes } from '../../../lib/algorithms/predict.js';
import { DEFAULT_VISIT_MINUTES } from '../../../lib/algorithms/rules.js';

test('uses the default when there are no visits yet', () => {
  assert.equal(predictVisitMinutes([], DEFAULT_VISIT_MINUTES.new), 10);
  assert.equal(predictVisitMinutes([], DEFAULT_VISIT_MINUTES.followUp), 6);
});

test('needs 10 visits before it uses the average', () => {
  assert.equal(predictVisitMinutes(Array(9).fill(14), 10), 10);
  assert.equal(predictVisitMinutes(Array(10).fill(14), 10), 14);
});

test('gives the average of the visits', () => {
  assert.equal(predictVisitMinutes([8, 12, 8, 12, 8, 12, 8, 12, 8, 12], 6), 10);
});

test('uses only the 30 newest visits', () => {
  const newest = Array(30).fill(8);
  const older = Array(20).fill(50);
  assert.equal(predictVisitMinutes([...newest, ...older], 10), 8);
});

test('ignores visits under 1 minute or over 60', () => {
  const visits = [0.5, 61, ...Array(10).fill(12)];
  assert.equal(predictVisitMinutes(visits, 10), 12);
});

test('ignored visits do not count towards the 10', () => {
  const visits = [0.5, 61, ...Array(8).fill(12)];
  assert.equal(predictVisitMinutes(visits, 10), 10);
});

test('keeps visits of exactly 1 and 60 minutes', () => {
  const visits = [...Array(5).fill(1), ...Array(5).fill(60)];
  assert.equal(predictVisitMinutes(visits, 10), 30.5);
});
