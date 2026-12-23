import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lastDayToPlan, yearNote } from '@/lib/time/planAhead';

const TODAY = '2026-12-22';
const at = (date) => `${date}T04:15:00Z`; // 10:00 in Nepal

test('the last day to plan is 365 days ahead, also in a leap year', () => {
  assert.equal(lastDayToPlan(TODAY), '2027-12-22');
  assert.equal(lastDayToPlan('2027-12-22'), '2028-12-21');
});

test('a new year alone adds nothing, because January is next month', () => {
  assert.equal(yearNote(at('2026-12-31'), TODAY), '');
  assert.equal(yearNote(at('2027-01-01'), TODAY), '');
  assert.equal(yearNote(at('2027-01-07'), TODAY), '');
});

test('a visit more than 180 days ahead shows its year', () => {
  assert.equal(yearNote(at('2027-06-20'), TODAY), '');
  assert.equal(yearNote(at('2027-06-21'), TODAY), ' 2027');
  assert.equal(yearNote(at('2126-01-07'), TODAY), ' 2126');
});

test('the same year is written too, or 28 December would look like last week', () => {
  assert.equal(yearNote(at('2027-12-28'), '2027-01-03'), ' 2027');
});

test('the day counts in Nepal, where it begins before the one in London', () => {
  assert.equal(yearNote('2027-06-20T18:14:00Z', TODAY), '');
  assert.equal(yearNote('2027-06-20T18:15:00Z', TODAY), ' 2027');
});
