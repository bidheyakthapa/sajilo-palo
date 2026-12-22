import { checkPromise } from './checkPromise.js';
import { compareMethods } from './compareMethods.js';
import { DAYS_WITH_BOOKINGS, DAYS_WITHOUT_BOOKINGS } from './hospital.js';
import { lineMethods, sortMethods } from './methods.js';
import { describeGuesses, printComparison, printTable, promiseHeadings } from './tables.js';

const [, NORMAL_DAY, BUSY_DAY] = DAYS_WITH_BOOKINGS;

// Each estimate plays the day 1,000 times, so these parts use fewer days than the comparisons.
const RANGE_DAYS_SHARE = 1 / 10;
const LIMITS_DAYS_SHARE = 1 / 20;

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
  const change = (key, value) => ({ department, past }) => ({ department, past: { ...past, [key]: value } });
  const leaveOut = (list) => ({ department, past }) => ({ department: { ...department, [list]: [] }, past });
  const cases = [
    { name: 'Nothing changed' },
    { name: 'Estimate forgets new walk-ins', forget: change('walkIns', []) },
    { name: 'Estimate forgets new priority patients', forget: change('priorityShare', 0) },
    { name: 'Estimate forgets people who are paying', forget: leaveOut('paying') },
    { name: 'Estimate forgets appointments not here yet', forget: leaveOut('appointments') },
    { name: 'Estimate forgets later lab visits', forget: change('labShare', 0) },
    { name: 'Some doctors are 20% slower or faster today', paceSpread: 0.2 },
    { name: 'A busy day when a normal one was expected', usualDayType: NORMAL_DAY },
  ];
  const rows = cases.map(({ name, ...options }) => {
    const guesses = checkPromise(BUSY_DAY, days * LIMITS_DAYS_SHARE, seed, options);
    return [name, ...describeGuesses(guesses)];
  });
  printTable('Busy days, when something is wrong', ['Case', ...promiseHeadings], rows);
}

/** The parts of the simulator, by the name used on the command line. */
export const parts = { lines: compareLines, sorting: compareSorting, range: checkRange, limits: testLimits };
