import { predictWithForest } from '../../lib/algorithms/forest/predictWithForest.js';
import { findAverageError } from './errors.js';

const SHUFFLES = 5;

/**
 * Finds how much each input matters. One input is shuffled between the test
 * visits, so it means nothing any more. The more the error grows, the more the
 * forest needed it.
 * @returns {{ input: string, 'minutes worse without it': string }[]}
 */
export function measureImportance(forest, visits, inputs, random) {
  const errorBefore = findForestError(forest, visits);
  return inputs.map((input) => {
    let growth = 0;
    for (let count = 0; count < SHUFFLES; count += 1) {
      growth += findForestError(forest, shuffleInput(visits, input, random)) - errorBefore;
    }
    return { input, 'minutes worse without it': (growth / SHUFFLES).toFixed(3) };
  });
}

function findForestError(forest, visits) {
  return findAverageError(visits, visits.map((visit) => predictWithForest(forest, visit)));
}

function shuffleInput(visits, input, random) {
  const values = visits.map((visit) => visit[input]);
  return visits.map((visit) => {
    const position = Math.floor(random() * values.length);
    const [value] = values.splice(position, 1);
    return { ...visit, [input]: value };
  });
}
