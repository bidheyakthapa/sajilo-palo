/**
 * Finds the question that leaves the minutes on each side most alike.
 * @param {import('./types.js').Example[]} examples
 * @param {number[]} columns The columns it may ask about
 * @param {number} smallestLeaf Each side must keep at least this many examples
 * @returns {import('./types.js').Split|null} Null when no question is possible
 */
export function findBestSplit(examples, columns, smallestLeaf) {
  let best = null;
  for (const column of columns) {
    const split = findBestLimit(examples, column, smallestLeaf);
    if (split && (best === null || split.spread < best.spread)) best = split;
  }
  return best;
}

// Everyone starts on the right. They move left one by one, smallest number first,
// and each stopping place is tried as the limit.
function findBestLimit(examples, column, smallestLeaf) {
  const sorted = [...examples].sort((a, b) => a.numbers[column] - b.numbers[column]);
  const left = { count: 0, sum: 0, sumOfSquares: 0 };
  const right = { count: 0, sum: 0, sumOfSquares: 0 };
  for (const example of sorted) addMinutes(right, example.minutes);

  let best = null;
  for (let index = 0; index < sorted.length - 1; index += 1) {
    addMinutes(left, sorted[index].minutes);
    removeMinutes(right, sorted[index].minutes);

    const limit = sorted[index].numbers[column];
    const nextHasSameNumber = sorted[index + 1].numbers[column] === limit;
    if (nextHasSameNumber || left.count < smallestLeaf || right.count < smallestLeaf) continue;

    const spread = measureSpread(left) + measureSpread(right);
    if (best === null || spread < best.spread) best = { column, limit, spread };
  }
  return best;
}

function addMinutes(side, minutes) {
  side.count += 1;
  side.sum += minutes;
  side.sumOfSquares += minutes ** 2;
}

function removeMinutes(side, minutes) {
  side.count -= 1;
  side.sum -= minutes;
  side.sumOfSquares -= minutes ** 2;
}

// The total of (minutes - average) squared. This form gives the same answer
// without going through the whole side again for every limit.
function measureSpread(side) {
  return side.sumOfSquares - side.sum ** 2 / side.count;
}
