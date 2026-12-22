/**
 * Lists the columns a tree can ask about. A number is one column. A choice, such
 * as the doctor, becomes one yes or no column for each doctor in the past visits.
 * @param {object[]} visits
 * @param {import('./types.js').Inputs} inputs
 * @returns {import('./types.js').Column[]}
 */
export function listColumns(visits, inputs) {
  const numberColumns = inputs.numbers.map((input) => ({ input }));
  const choiceColumns = inputs.choices.flatMap((input) => {
    const choices = new Set(visits.map((visit) => visit[input]));
    return [...choices].map((choice) => ({ input, choice }));
  });
  return [...numberColumns, ...choiceColumns];
}

/**
 * Turns the facts about one visit into numbers, in the order of the columns.
 * A choice never seen before, such as a new doctor, gives 0 in all its columns.
 * @param {object} visit
 * @param {import('./types.js').Column[]} columns
 * @returns {number[]}
 */
export function toNumbers(visit, columns) {
  return columns.map((column) => {
    const value = visit[column.input];
    return Number('choice' in column ? value === column.choice : value);
  });
}
