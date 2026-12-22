import { mkdir, writeFile } from 'node:fs/promises';
import { toNumbers } from '../../lib/algorithms/forest/columns.js';

const FOLDER = 'data/forest';

/** Python gets exactly the same numbers and settings, so only the code is different. */
export async function saveForPython(name, { columns, settings, train, test, predictions }) {
  const prepare = (visits) => ({
    numbers: visits.map((visit) => toNumbers(visit, columns)),
    minutes: visits.map((visit) => visit.minutes),
  });
  const table = { settings, train: prepare(train), test: prepare(test), predictions };
  await mkdir(FOLDER, { recursive: true });
  await writeFile(`${FOLDER}/${name}.json`, JSON.stringify(table));
}
