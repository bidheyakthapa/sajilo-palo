import { toNumbers } from './columns.js';

/**
 * Asks every tree, then gives the average of their answers.
 * @param {import('./types.js').Forest} forest
 * @param {object} visit
 * @returns {number} Minutes
 */
export function predictWithForest(forest, visit) {
  const numbers = toNumbers(visit, forest.columns);
  const total = forest.trees.reduce((sum, tree) => sum + predictWithTree(tree, numbers), 0);
  return total / forest.trees.length;
}

/** Follows one tree's questions down to a leaf. */
export function predictWithTree(tree, numbers) {
  let place = tree;
  while ('left' in place) {
    place = numbers[place.column] <= place.limit ? place.left : place.right;
  }
  return place.minutes;
}
