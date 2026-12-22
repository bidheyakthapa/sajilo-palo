/**
 * The shapes of data the forest works with.
 */

/**
 * A past visit, ready for a tree. A tree reads only numbers.
 * @typedef {object} Example
 * @property {number[]} numbers One number for each column
 * @property {number} minutes How long the visit really took
 */

/**
 * A question that divides examples in two: is this column's number at most `limit`?
 * @typedef {object} Split
 * @property {number} column
 * @property {number} limit
 * @property {number} spread How different the minutes still are inside the two sides
 */

/**
 * The end of a path through the tree.
 * @typedef {object} Leaf
 * @property {number} minutes The answer
 */

/**
 * A question in the tree. "Yes" goes left and "no" goes right.
 * @typedef {object} Branch
 * @property {number} column
 * @property {number} limit
 * @property {Branch|Leaf} left
 * @property {Branch|Leaf} right
 */

/**
 * Which facts about a visit the forest may use.
 * @typedef {object} Inputs
 * @property {string[]} numbers Facts with an order, and yes or no facts
 * @property {string[]} choices Facts with no order, such as the doctor
 */

/**
 * One number a tree can ask about.
 * @typedef {object} Column
 * @property {string} input The fact it comes from
 * @property {*} [choice] Only for choices. The column is 1 when the fact equals this
 */

/**
 * @typedef {object} Forest
 * @property {Column[]} columns
 * @property {(Branch|Leaf)[]} trees
 */

export {};
