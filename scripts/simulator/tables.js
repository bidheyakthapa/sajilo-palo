import { average, marginOfError } from './statistics.js';

/** Prints a table that can be pasted into a page as it is. */
export function printTable(title, headings, rows) {
  const lines = [headings, headings.map(() => '---'), ...rows];
  console.log(`\n**${title}**\n`);
  for (const cells of lines) console.log(`| ${cells.join(' | ')} |`);
}

/**
 * One row per method: the average day, and how sure we are of the difference
 * from the first method.
 */
export function printComparison(title, columns, comparison) {
  const rows = comparison.map(({ name, results }, index) => [
    name,
    ...columns.map(({ measure }) => describeResult(results[measure], index === 0)),
  ]);
  printTable(title, ['Method', ...columns.map(({ heading }) => heading)], rows);
}

function describeResult({ average: middle, lowDay, highDay, difference, margin }, isFirst) {
  const days = `${middle.toFixed(1)} (${lowDay.toFixed(0)} to ${highDay.toFixed(0)})`;
  if (isFirst) return days;
  return `${days}, ${describeDifference(difference)} ± ${roundUp(margin).toFixed(1)}`;
}

function describeDifference(difference) {
  const rounded = Math.round(difference * 10) / 10;
  if (rounded === 0) return '0.0';
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)}`;
}

// Rounded up, so that a small margin is never shown as no margin at all.
function roundUp(margin) {
  return Math.ceil(margin * 10) / 10;
}

export const promiseHeadings = [
  'Patients', 'Before rounding', 'Shown to the patient', 'Called before the range', 'Range is about',
];

/**
 * How often one group of guesses was right.
 * @param {import('./checkPromise.js').Guess[]} guesses
 * @returns {string[]} The cells under `promiseHeadings`
 */
export function describeGuesses(guesses) {
  return [
    String(guesses.length),
    describeShare(guesses, 'isInside'),
    describeShare(guesses, 'isInsideShown'),
    describeShare(guesses, 'isBeforeShown'),
    `${average(guesses.map(({ shownMinutes }) => shownMinutes)).toFixed(0)} min`,
  ];
}

// Patients on the same day are right or wrong together, so the margin counts days, not patients.
function describeShare(guesses, answer) {
  const share = average(guesses.map((guess) => Number(guess[answer])));
  const surpriseByDay = new Map();
  for (const guess of guesses) {
    const surprise = Number(guess[answer]) - share;
    surpriseByDay.set(guess.dayNumber, (surpriseByDay.get(guess.dayNumber) ?? 0) + surprise);
  }
  const patientsPerDay = guesses.length / surpriseByDay.size;
  const margin = marginOfError([...surpriseByDay.values()]) / patientsPerDay;
  return `${(share * 100).toFixed(0)}% ± ${(margin * 100).toFixed(0)}`;
}
