import { listColumns, toNumbers } from './columns.js';
import { growTree } from './growTree.js';

/**
 * Grows many trees. Each one learns from its own random sample of the visits.
 * @param {object[]} visits Past visits, each with its `minutes`. At least one
 * @param {import('./types.js').Inputs} inputs
 * @param {{ treeCount: number, deepestLevel: number, smallestLeaf: number }} settings
 * @param {() => number} random Gives numbers from 0 up to 1
 * @returns {import('./types.js').Forest}
 */
export function growForest(visits, inputs, settings, random) {
  const columns = listColumns(visits, inputs);
  const examples = visits.map((visit) => ({
    numbers: toNumbers(visit, columns),
    minutes: visit.minutes,
  }));
  const treeSettings = { ...settings, columnsToTry: countColumnsToTry(columns.length) };

  const trees = [];
  for (let count = 0; count < settings.treeCount; count += 1) {
    trees.push(growTree(pickSample(examples, random), treeSettings, random));
  }
  return { columns, trees };
}

/** Each question may choose from a random third of the columns, and at least one. */
export function countColumnsToTry(columnCount) {
  return Math.max(1, Math.floor(columnCount / 3));
}

// As many as the original, but the same example can be picked more than once.
function pickSample(examples, random) {
  return examples.map(() => examples[Math.floor(random() * examples.length)]);
}
