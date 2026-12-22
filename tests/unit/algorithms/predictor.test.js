import assert from 'node:assert/strict';
import { test } from 'node:test';
import { predictWithSetting, trainVisitForest } from '../../../lib/algorithms/predictor.js';
import { createRandom } from '../../../lib/algorithms/random.js';

const SENIOR_FOLLOW_UP = { departmentId: 1, doctorId: 2, isFollowUp: true, ageGroup: 'senior', hour: 11 };
const TEN_VISITS = Array(10).fill(9);

// Seniors take 14 minutes and everyone else 7.
function makeVisits(count) {
  return Array.from({ length: count }, (_, index) => {
    const ageGroup = index % 2 === 0 ? 'senior' : 'adult';
    return {
      departmentId: 1,
      doctorId: 1 + (index % 3),
      isFollowUp: index % 5 === 0,
      ageGroup,
      hour: 9 + (index % 7),
      minutes: ageGroup === 'senior' ? 14 : 7,
    };
  });
}

function predict(predictor, forest, visit = SENIOR_FOLLOW_UP) {
  const known = { visit, forest, pastMinutes: TEN_VISITS, defaultMinutes: 6 };
  return predictWithSetting(predictor, known);
}

test('the setting chooses between the average and the forest', () => {
  const forest = trainVisitForest(makeVisits(300), createRandom(1));
  assert.equal(predict('average', forest), 9);
  assert.ok(predict('forest', forest) > 11);
});

test('the average answers while there is no forest', () => {
  assert.equal(predict('forest', null), 9);
});

test('a visit with a missing fact is left out, and the average answers for it', () => {
  const forest = trainVisitForest(makeVisits(300), createRandom(1));
  for (const hour of [null, undefined]) {
    const incomplete = { ...SENIOR_FOLLOW_UP, hour };
    const visits = [...makeVisits(300), { ...incomplete, minutes: 14 }];
    assert.deepEqual(trainVisitForest(visits, createRandom(1)), forest);
    assert.equal(predict('forest', forest, incomplete), 9);
  }
});

test('a forest needs 300 real visits', () => {
  assert.equal(trainVisitForest(makeVisits(299), createRandom(1)), null);

  const forgottenButton = { ...SENIOR_FOLLOW_UP, minutes: 240 };
  assert.equal(trainVisitForest([...makeVisits(299), forgottenButton], createRandom(1)), null);
});
