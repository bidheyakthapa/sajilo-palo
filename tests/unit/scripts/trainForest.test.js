import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRandom } from '../../../lib/algorithms/random.js';
import { predictAverageByType, predictPlainAverage, predictRecentAverage } from '../../../scripts/forest/averages.js';
import { compareMethods } from '../../../scripts/forest/compare.js';
import { findAverageError, findRootMeanSquaredError } from '../../../scripts/forest/errors.js';
import { parseVisits } from '../../../scripts/forest/hanguData.js';
import { predictFromPastAverage } from '../../../scripts/forest/pastAverageLine.js';
import { addPastAverages, splitBySession } from '../../../scripts/forest/prepareVisits.js';

function makeVisit(session, visitNumber, minutes, patient = `${session}-${visitNumber}`) {
  return { session, visitNumber, minutes, patient };
}

test('reads a visit, and leaves out the start and payment times', () => {
  // Made-up rows in the real file's format.
  const text = [
    'ID,Session,Month,DayOfWeek,WorkingDay,AM_PM,Visit.No,Gender,M.Cancer,S.Cancer,StartTime,PayTime,Address,ServTime',
    'P1,3,May,Saturday,FALSE,afternoon,2,M,TRUE,FALSE,14:00:00,14:20:00,NA,600',
  ].join('\n');

  assert.deepEqual(parseVisits(text), [
    {
      patient: 'P1',
      session: 3,
      visitNumber: 2,
      isAfternoon: true,
      weekday: 'Saturday',
      isMale: true,
      cameForCancer: true,
      hasOtherCancer: false,
      address: 'NA',
      minutes: 10,
    },
  ]);
});

test('trains on earlier sessions and tests on later ones', () => {
  const visits = [1, 1, 2, 3, 4, 5, 5].map((session) => makeVisit(session, 1, 10));
  const { train, test: later } = splitBySession(visits, 0.8);
  assert.deepEqual(train.map((visit) => visit.session), [1, 1, 2, 3, 4]);
  assert.deepEqual(later.map((visit) => visit.session), [5, 5]);
});

test("a patient's past average never includes the visit itself", () => {
  const visits = [makeVisit(1, 1, 20, 'Ram'), makeVisit(2, 2, 10, 'Ram'), makeVisit(3, 3, 5, 'Ram')];
  assert.deepEqual(addPastAverages(visits).map((visit) => visit.pastAverage), [0, 20, 15]);
});

test('the simple averages learn only from the training visits', () => {
  const train = [makeVisit(1, 1, 14), makeVisit(1, 1, 16), makeVisit(1, 4, 6)];
  const later = [makeVisit(2, 1, 50), makeVisit(2, 2, 50)];
  assert.deepEqual(predictPlainAverage(train, later), [12, 12]);
  assert.deepEqual(predictAverageByType(train, later), [15, 6]);
});

test('the recent average uses sessions that are over, never the current one', () => {
  const train = Array.from({ length: 10 }, () => makeVisit(1, 1, 12));
  const later = [makeVisit(2, 1, 34), makeVisit(2, 1, 34), makeVisit(3, 1, 34)];
  const [first, second, third] = predictRecentAverage(train, later);
  assert.deepEqual([first, second], [12, 12]);
  assert.equal(third, (10 * 12 + 2 * 34) / 12);
});

test("the line follows the patient's past visits, and a patient without any gets the average", () => {
  // Every returning visit here takes 2 minutes plus half the past average.
  const returning = [8, 12, 20].map((pastAverage) => ({ ...makeVisit(1, 2, 2 + pastAverage / 2), pastAverage }));
  const train = [{ ...makeVisit(1, 1, 15), pastAverage: 0 }, ...returning];
  const later = [{ ...makeVisit(2, 2, 0), pastAverage: 16 }, { ...makeVisit(2, 1, 0), pastAverage: 0 }];
  const [forReturning, forNew] = predictFromPastAverage(train, later);
  assert.ok(Math.abs(forReturning - 10) < 1e-9);
  assert.equal(forNew, 15);
});

test('measures the errors in minutes', () => {
  const visits = [makeVisit(1, 1, 10), makeVisit(1, 1, 10), makeVisit(2, 1, 10)];
  const predictions = [11, 9, 17];
  assert.equal(findAverageError(visits, predictions), 3);
  assert.equal(findRootMeanSquaredError(visits, predictions), Math.sqrt(17));
});

test('a method that is always 2 minutes better has no luck in its gain', () => {
  const visits = [makeVisit(1, 1, 10), makeVisit(1, 1, 12), makeVisit(2, 1, 9)];
  const oneAway = visits.map((visit) => visit.minutes + 1);
  const threeAway = visits.map((visit) => visit.minutes + 3);
  assert.deepEqual(compareMethods(visits, oneAway, threeAway, createRandom(1)), {
    gain: 2,
    lowest: 2,
    highest: 2,
    sessionsWon: 2,
    sessions: 2,
  });
});

test('the range includes zero when each method wins half of the sessions', () => {
  const visits = Array.from({ length: 40 }, (_, index) => makeVisit(index, 1, 10));
  const goodInEven = visits.map((visit) => (visit.session % 2 === 0 ? 10 : 12));
  const goodInOdd = visits.map((visit) => (visit.session % 2 === 0 ? 12 : 10));
  const { gain, lowest, highest, sessionsWon } = compareMethods(visits, goodInEven, goodInOdd, createRandom(1));
  assert.equal(gain, 0);
  assert.ok(lowest < 0 && highest > 0);
  assert.equal(sessionsWon, 20);
});
