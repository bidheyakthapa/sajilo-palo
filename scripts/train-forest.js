import { countColumnsToTry, growForest } from '../lib/algorithms/forest/growForest.js';
import { predictWithForest } from '../lib/algorithms/forest/predictWithForest.js';
import { FOREST_SETTINGS } from '../lib/algorithms/forest/settings.js';
import { createRandom } from '../lib/algorithms/random.js';
import { predictAverageByType, predictPlainAverage, predictRecentAverage } from './forest/averages.js';
import { compareMethods } from './forest/compare.js';
import { findAverageError, findRootMeanSquaredError } from './forest/errors.js';
import { loadHanguVisits } from './forest/hanguData.js';
import { measureImportance } from './forest/importance.js';
import { INPUT_SETS } from './forest/inputs.js';
import { predictFromPastAverage } from './forest/pastAverageLine.js';
import { addPastAverages, splitBySession } from './forest/prepareVisits.js';
import { readSeed } from './forest/readSeed.js';
import { saveForPython } from './forest/saveForPython.js';

const SHARE_TO_TRAIN = 0.8;
const BY_TYPE = 'average by visit type';
const LINE = "line from the patient's past visits";

const seed = readSeed(process.argv[2]);
const visits = addPastAverages(await loadHanguVisits());
const { train, test } = splitBySession(visits, SHARE_TO_TRAIN);
console.log(`Learning from ${train.length} visits, testing on ${test.length} later ones. Seed ${seed}.`);

const predictions = {
  'plain average': predictPlainAverage(train, test),
  [BY_TYPE]: predictAverageByType(train, test),
  'last 30 of the same type': predictRecentAverage(train, test),
  [LINE]: predictFromPastAverage(train, test),
};
for (const [name, inputs] of Object.entries(INPUT_SETS)) {
  predictions[`forest, ${name}`] = await tryForest(name, inputs);
}
showErrors();
showComparisons();

async function tryForest(name, inputs) {
  const forest = growForest(train, inputs, FOREST_SETTINGS, createRandom(seed));
  const forestPredictions = test.map((visit) => predictWithForest(forest, visit));

  console.log(`\nWhich inputs mattered to the forest "${name}"`);
  const inputNames = [...inputs.numbers, ...inputs.choices];
  console.table(measureImportance(forest, test, inputNames, createRandom(seed)));

  const settings = { ...FOREST_SETTINGS, columnsToTry: countColumnsToTry(forest.columns.length), seed };
  const { columns } = forest;
  await saveForPython(name, { columns, settings, train, test, predictions: forestPredictions });
  return forestPredictions;
}

function showErrors() {
  console.log('\nErrors in minutes. Smaller is better');
  const rows = Object.entries(predictions).map(([method, guesses]) => ({
    method,
    'average error': findAverageError(test, guesses).toFixed(3),
    'root mean squared error': findRootMeanSquaredError(test, guesses).toFixed(3),
  }));
  console.table(rows);
}

function showComparisons() {
  console.log('\nMinutes better than another method, with a 95% range. A range with 0 in it is a tie');
  const forests = Object.keys(INPUT_SETS).map((name) => `forest, ${name}`);
  const pairs = [...forests, LINE].map((method) => [method, BY_TYPE]);
  pairs.push(['forest, more', LINE], ['forest, more-no-cancer', LINE]);

  const rows = pairs.map(([method, other]) => {
    const result = compareMethods(test, predictions[method], predictions[other], createRandom(seed));
    return {
      method,
      'compared with': other,
      gain: result.gain.toFixed(3),
      range: `${result.lowest.toFixed(3)} to ${result.highest.toFixed(3)}`,
      'sessions won': `${result.sessionsWon} of ${result.sessions}`,
    };
  });
  console.table(rows);
}
