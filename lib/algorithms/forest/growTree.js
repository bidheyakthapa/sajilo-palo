import { findBestSplit } from './findBestSplit.js';

/**
 * Grows one tree: asks the best question, then does the same again on each side.
 * @param {import('./types.js').Example[]} examples At least one
 * @param {{ deepestLevel: number, smallestLeaf: number, columnsToTry: number }} settings
 * @param {() => number} random Gives numbers from 0 up to 1
 * @param {number} [level] How many questions were asked before this one
 * @returns {import('./types.js').Branch|import('./types.js').Leaf}
 */
export function growTree(examples, settings, random, level = 0) {
  if (level === settings.deepestLevel) return makeLeaf(examples);

  const split = chooseSplit(examples, settings, random);
  if (split === null) return makeLeaf(examples);

  const { column, limit } = split;
  const left = examples.filter((example) => example.numbers[column] <= limit);
  const right = examples.filter((example) => example.numbers[column] > limit);
  return {
    column,
    limit,
    left: growTree(left, settings, random, level + 1),
    right: growTree(right, settings, random, level + 1),
  };
}

function makeLeaf(examples) {
  const total = examples.reduce((sum, example) => sum + example.minutes, 0);
  return { minutes: total / examples.length };
}

// Tries a few random columns. If none of them can divide the examples, it tries
// a few others, so a tree does not stop early because of an unlucky pick.
function chooseSplit(examples, { columnsToTry, smallestLeaf }, random) {
  const available = examples[0].numbers.map((_, column) => column);
  let split = null;
  while (split === null && available.length > 0) {
    split = findBestSplit(examples, takeAtRandom(available, columnsToTry, random), smallestLeaf);
  }
  return split;
}

// Takes the columns out of the list, so none is tried twice.
function takeAtRandom(columns, count, random) {
  const taken = [];
  while (taken.length < count && columns.length > 0) {
    const position = Math.floor(random() * columns.length);
    taken.push(...columns.splice(position, 1));
  }
  return taken;
}
