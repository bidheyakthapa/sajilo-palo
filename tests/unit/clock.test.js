import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  dateInNepal,
  formatDate,
  formatDayAndDate,
  formatShortDayAndDate,
  formatTime,
  now,
  todayInNepal,
} from '@/lib/time/clock';
import { moveClock } from '@/lib/time/demoClock';

const TEN_O_CLOCK = new Date('2026-12-22T10:00:00+05:45');
const TEN_TWENTY = new Date('2026-12-22T10:20:00+05:45');

afterEach(() => {
  delete process.env.DEMO_CLOCK_OFFSET_MINUTES;
  delete process.env.DEMO_CLOCK_SPEED;
  delete process.env.DEMO_CLOCK_STARTED_AT;
});

test('the clock shows the real time when no demo settings are given', () => {
  assert.deepEqual(moveClock(TEN_O_CLOCK, {}), TEN_O_CLOCK);
  assert.ok(Math.abs(now() - Date.now()) < 1000);
});

test('an offset moves the clock forward or back', () => {
  assert.equal(formatTime(moveClock(TEN_O_CLOCK, { offsetMinutes: 90 })), '11:30');
  assert.equal(formatTime(moveClock(TEN_O_CLOCK, { offsetMinutes: -30 })), '9:30');
});

test('at speed 3, twenty real minutes become one hour', () => {
  const shown = moveClock(TEN_TWENTY, { speed: 3, startedAt: TEN_O_CLOCK });
  assert.equal(formatTime(shown), '11:00');
});

test('time passes at normal speed before the start moment', () => {
  const nineOClock = new Date('2026-12-22T09:00:00+05:45');
  const demo = { speed: 10, startedAt: TEN_O_CLOCK };
  assert.equal(formatTime(moveClock(nineOClock, demo)), '9:00');
  assert.equal(formatTime(moveClock(TEN_O_CLOCK, demo)), '10:00');
  assert.equal(formatTime(moveClock(nineOClock, { ...demo, offsetMinutes: 30 })), '9:30');
});

test('now reads the demo settings from the environment', () => {
  process.env.DEMO_CLOCK_STARTED_AT = new Date(Date.now() - 60_000).toISOString();
  process.env.DEMO_CLOCK_SPEED = '10';
  process.env.DEMO_CLOCK_OFFSET_MINUTES = '5';

  const minutesAhead = (now() - Date.now()) / 60_000;
  assert.ok(Math.abs(minutesAhead - 14) < 0.1, `was ${minutesAhead} minutes ahead`);
});

test('a typing mistake in a setting gives an error that names the setting', () => {
  process.env.DEMO_CLOCK_SPEED = 'fast';
  assert.throws(now, /DEMO_CLOCK_SPEED must be a number, not "fast"/);

  process.env.DEMO_CLOCK_SPEED = '2';
  process.env.DEMO_CLOCK_STARTED_AT = 'ten';
  assert.throws(now, /DEMO_CLOCK_STARTED_AT must be a date, not "ten"/);
});

test('the date changes at midnight in Nepal, not at midnight UTC', () => {
  assert.equal(dateInNepal(new Date('2026-12-22T18:14:00Z')), '2026-12-22');
  assert.equal(dateInNepal(new Date('2026-12-22T18:15:00Z')), '2026-12-23');
  assert.equal(todayInNepal(), dateInNepal(new Date()));
});

test('times and dates are written in Nepal time', () => {
  assert.equal(formatTime('2026-12-22T05:30:00Z'), '11:15');
  assert.equal(formatTime('2026-12-22T07:15:00Z'), '1:00');
  assert.equal(formatTime('2026-12-22T06:30:00Z'), '12:15');
  assert.equal(formatDate(TEN_O_CLOCK), '22 December');
  assert.equal(formatDayAndDate(TEN_O_CLOCK), 'Tuesday 22 December');
  assert.equal(formatShortDayAndDate(TEN_O_CLOCK), 'Tue 22 December');
});
