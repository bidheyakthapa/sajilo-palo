import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listColumns, toNumbers } from '../../../../lib/algorithms/forest/columns.js';
import { countColumnsToTry, growForest } from '../../../../lib/algorithms/forest/growForest.js';
import { predictWithForest } from '../../../../lib/algorithms/forest/predictWithForest.js';
import { FOREST_SETTINGS } from '../../../../lib/algorithms/forest/settings.js';
import { createRandom } from '../../../../lib/algorithms/random.js';

const INPUTS = { numbers: ['isFollowUp', 'hour'], choices: ['doctor'] };

// Follow-ups take 6 minutes and new visits 12. Dr. Thapa needs 5 more. The hour changes nothing.
function realMinutes(visit) {
  return (visit.isFollowUp ? 6 : 12) + (visit.doctor === 'Thapa' ? 5 : 0);
}

function makeVisits(count) {
  const random = createRandom(99);
  return Array.from({ length: count }, () => {
    const visit = {
      isFollowUp: random() < 0.5,
      hour: 9 + Math.floor(random() * 8),
      doctor: random() < 0.5 ? 'Sharma' : 'Thapa',
    };
    const noise = random() * 2 - 1;
    return { ...visit, minutes: realMinutes(visit) + noise };
  });
}

function growWithSeed(seed, visits = makeVisits(400)) {
  return growForest(visits, INPUTS, FOREST_SETTINGS, createRandom(seed));
}

test('a doctor becomes one yes or no column each', () => {
  const visits = [{ hour: 9, doctor: 'Sharma' }, { hour: 10, doctor: 'Thapa' }];
  const columns = listColumns(visits, { numbers: ['hour'], choices: ['doctor'] });

  assert.deepEqual(columns, [
    { input: 'hour' },
    { input: 'doctor', choice: 'Sharma' },
    { input: 'doctor', choice: 'Thapa' },
  ]);
  assert.deepEqual(toNumbers({ hour: 14, doctor: 'Thapa' }, columns), [14, 0, 1]);
  assert.deepEqual(toNumbers({ hour: 14, doctor: 'Someone new' }, columns), [14, 0, 0]);
});

test('each question may choose from a third of the columns, and at least one', () => {
  assert.deepEqual([1, 2, 3, 9, 14].map(countColumnsToTry), [1, 1, 1, 3, 4]);
});

test('learns a clear pattern', () => {
  const forest = growWithSeed(1);
  assert.equal(forest.trees.length, 100);

  for (const isFollowUp of [true, false]) {
    for (const doctor of ['Sharma', 'Thapa']) {
      const visit = { isFollowUp, doctor, hour: 11 };
      const error = Math.abs(predictWithForest(forest, visit) - realMinutes(visit));
      assert.ok(error < 1.5, `${doctor}, follow-up ${isFollowUp}: ${error} minutes away`);
    }
  }
});

test('the same seed grows the same forest, and another seed does not', () => {
  assert.deepEqual(growWithSeed(5), growWithSeed(5));
  assert.notDeepEqual(growWithSeed(5), growWithSeed(6));
});

test('a forest can be saved as text and used again', () => {
  const forest = growWithSeed(1);
  const visit = { isFollowUp: true, doctor: 'Thapa', hour: 11 };
  const saved = JSON.parse(JSON.stringify(forest));
  assert.equal(predictWithForest(saved, visit), predictWithForest(forest, visit));
});

test('works with only one visit, and with only one input', () => {
  const oneVisit = [{ isFollowUp: false, hour: 9, doctor: 'Sharma', minutes: 13 }];
  assert.equal(predictWithForest(growWithSeed(1, oneVisit), oneVisit[0]), 13);

  const forest = growForest(makeVisits(50), { numbers: ['hour'], choices: [] }, FOREST_SETTINGS, createRandom(1));
  assert.ok(predictWithForest(forest, { hour: 9 }) > 0);
});

test('still answers for a doctor it has never seen', () => {
  const minutes = predictWithForest(growWithSeed(1), { isFollowUp: false, hour: 9, doctor: 'Someone new' });
  assert.ok(minutes > 5 && minutes < 18);
});
