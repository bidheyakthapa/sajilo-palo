import { checkPromise } from './checkPromise.js';
import { checkSteady } from './checkSteady.js';
import { compareMethods } from './compareMethods.js';
import { DAYS_WITH_BOOKINGS, DAYS_WITHOUT_BOOKINGS } from './hospital.js';
import { limitCases } from './limitCases.js';
import { choosingMethods, lineMethods, sharingMethods, sortMethods } from './methods.js';
import { describeGuesses, printComparison, printTable, promiseHeadings } from './tables.js';

const [, , BUSY_DAY] = DAYS_WITH_BOOKINGS;

// Each estimate plays the day 1,000 times, so these parts use fewer days than the comparisons.
const RANGE_DAYS_SHARE = 1 / 10;
const LIMITS_DAYS_SHARE = 1 / 20;
// Here every day has 30 estimates.
const STEADY_DAYS_SHARE = 1 / 200;

function compareLines(days, seed) {
  const columns = [
    { heading: 'Average wait', measure: 'averageWait' },
    { heading: 'Longest wait', measure: 'longestWait' },
    { heading: 'Past the appointment', measure: 'appointmentWait' },
    { heading: 'Priority wait', measure: 'priorityWait' },
  ];
  for (const dayType of DAYS_WITHOUT_BOOKINGS) {
    const comparison = compareMethods(dayType, lineMethods, days, seed);
    printComparison(`Choosing a line, ${dayType.name.toLowerCase()} days`, columns, comparison);
  }
}

function compareClosely(days, seed) {
  const waits = [
    { heading: 'Average wait', measure: 'averageWait' },
    { heading: 'Longest wait', measure: 'longestWait' },
  ];
  const changes = { heading: 'Walk-ins seen by another doctor, %', measure: 'changedDoctorPercent' };
  for (const dayType of DAYS_WITHOUT_BOOKINGS) {
    const name = dayType.name.toLowerCase();
    const choosing = compareMethods(dayType, choosingMethods, days, seed);
    printComparison(`Counting people or work, ${name} days`, waits, choosing);
    const sharing = compareMethods(dayType, sharingMethods, days, seed);
    printComparison(`Our lines or one shared line, ${name} days`, [...waits, changes], sharing);
  }
}

function compareSorting(days, seed) {
  const columns = [
    { heading: 'Past the appointment', measure: 'appointmentWait' },
    { heading: 'Walk-in wait', measure: 'walkInWait' },
    { heading: 'Average wait', measure: 'averageWait' },
    { heading: 'Longest wait', measure: 'longestWait' },
    { heading: 'Priority wait', measure: 'priorityWait' },
  ];
  for (const dayType of DAYS_WITH_BOOKINGS) {
    const comparison = compareMethods(dayType, sortMethods, days, seed);
    printComparison(`Sorting a line, ${dayType.name.toLowerCase()} days`, columns, comparison);
  }
}

function checkRange(days, seed) {
  const places = [
    { name: 'Next', from: 0, to: 0 },
    { name: '1 or 2 people ahead', from: 1, to: 2 },
    { name: '3 to 5 people ahead', from: 3, to: 5 },
    { name: '6 or more ahead', from: 6, to: Infinity },
  ];
  const guesses = DAYS_WITH_BOOKINGS.map((dayType) => ({
    name: `${dayType.name} days`,
    guesses: checkPromise(dayType, days * RANGE_DAYS_SHARE, seed),
  }));
  const rows = guesses.map((group) => [group.name, ...describeGuesses(group.guesses)]);
  printTable('Is the real start inside the range?', ['Kind of day', ...promiseHeadings], rows);

  // The same day number means a different day on quiet, normal and busy days.
  const all = guesses.flatMap((group) =>
    group.guesses.map((guess) => ({ ...guess, dayNumber: `${group.name} ${guess.dayNumber}` })),
  );
  const placeRows = places.map(({ name, from, to }) => [
    name,
    ...describeGuesses(all.filter(({ peopleAhead }) => peopleAhead >= from && peopleAhead <= to)),
  ]);
  printTable('The same, by place in the line', ['Place', ...promiseHeadings], placeRows);
}

function testLimits(days, seed) {
  const rows = limitCases.map(({ name, ...options }) => {
    const guesses = checkPromise(BUSY_DAY, days * LIMITS_DAYS_SHARE, seed, options);
    return [name, ...describeGuesses(guesses)];
  });
  printTable('Busy days, when something is wrong', ['Case', ...promiseHeadings], rows);
}

function watchPhones(days, seed) {
  const names = { newest: 'Always the newest range', steady: 'Ours: keep it while it is right' };
  const totals = checkSteady(BUSY_DAY, Math.ceil(days * STEADY_DAYS_SHARE), seed);
  const rows = Object.entries(totals).map(([way, { looks, changes, jumpsBack, right }]) => [
    names[way],
    ((changes / looks) * 60).toFixed(1),
    ((jumpsBack / looks) * 60).toFixed(1),
    `${((right / looks) * 100).toFixed(0)}%`,
  ]);
  const headings = ['What the phone shows', 'Changes an hour', 'Jumps back an hour', 'Is right'];
  printTable('Does the range stay still? Busy days', headings, rows);
}

/** The parts of the simulator, by the name used on the command line. */
export const parts = {
  lines: compareLines,
  close: compareClosely,
  sorting: compareSorting,
  range: checkRange,
  limits: testLimits,
  steady: watchPhones,
};
