import { mkdir, writeFile } from 'node:fs/promises';
import { toNumbers } from '../lib/algorithms/forest/columns.js';
import { countColumnsToTry, growForest } from '../lib/algorithms/forest/growForest.js';
import { predictWithForest } from '../lib/algorithms/forest/predictWithForest.js';
import { FOREST_SETTINGS } from '../lib/algorithms/forest/settings.js';
import { createRandom } from '../lib/algorithms/random.js';
import { predictAverageByType, predictPlainAverage, predictRecentAverage } from './forest/averages.js';
import { countSessionsWon, findAverageError, findRootMeanSquaredError } from './forest/errors.js';
import { loadHanguVisits } from './forest/hanguData.js';
import { measureImportance } from './forest/importance.js';
import { predictFromPastAverage } from './forest/pastAverageLine.js';
import { addPastAverages, splitBySession } from './forest/prepareVisits.js';
import { readSeed } from './forest/readSeed.js';

const SHARE_TO_TRAIN = 0.8;
const PLANNED_INPUTS = {
  numbers: ['visitNumber', 'isAfternoon', 'isMale', 'cameForCancer', 'hasOtherCancer'],
  choices: ['weekday'],
};
const MORE_INPUTS = {
  numbers: [...PLANNED_INPUTS.numbers, 'pastAverage'],
  choices: [...PLANNED_INPUTS.choices, 'address'],
};

const seed = readSeed(process.argv[2]);
const visits = addPastAverages(await loadHanguVisits());
const { train, test } = splitBySession(visits, SHARE_TO_TRAIN);
console.log(`Learning from ${train.length} visits, testing on ${test.length} later ones. Seed ${seed}.`);

const averageByType = predictAverageByType(train, test);
showErrors({
  'Plain average': predictPlainAverage(train, test),
  'Average by visit type': averageByType,
  'Last 30 of the same type': predictRecentAverage(train, test),
  "Line from the patient's past visits": predictFromPastAverage(train, test),
});
await tryForest('planned', PLANNED_INPUTS);
await tryForest('more', MORE_INPUTS);

async function tryForest(name, inputs) {
  const forest = growForest(train, inputs, FOREST_SETTINGS, createRandom(seed));
  const predictions = test.map((visit) => predictWithForest(forest, visit));
  showErrors({ [`Our forest, ${name} inputs`]: predictions });

  const { won, sessions } = countSessionsWon(test, predictions, averageByType);
  console.log(`Better than the average by visit type in ${won} of ${sessions} sessions.`);

  const inputNames = [...inputs.numbers, ...inputs.choices];
  console.table(measureImportance(forest, test, inputNames, createRandom(seed)));
  await saveForPython(name, forest.columns, predictions);
}

function showErrors(methods) {
  const rows = Object.entries(methods).map(([method, predictions]) => ({
    method,
    'average error': findAverageError(test, predictions).toFixed(3),
    'root mean squared error': findRootMeanSquaredError(test, predictions).toFixed(3),
  }));
  console.table(rows);
}

// Python gets exactly the same numbers and settings, so only the code is different.
async function saveForPython(name, columns, predictions) {
  const prepare = (part) => ({
    numbers: part.map((visit) => toNumbers(visit, columns)),
    minutes: part.map((visit) => visit.minutes),
  });
  const settings = { ...FOREST_SETTINGS, columnsToTry: countColumnsToTry(columns.length), seed };
  const table = { settings, train: prepare(train), test: prepare(test), predictions };
  await mkdir('data/forest', { recursive: true });
  await writeFile(`data/forest/${name}.json`, JSON.stringify(table));
}
