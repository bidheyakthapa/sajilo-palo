/** How many minutes a prediction is wrong by, on average. */
export function findAverageError(visits, predictions) {
  return average(visits.map((visit, index) => Math.abs(visit.minutes - predictions[index])));
}

/** Like the average error, but big mistakes count for more. */
export function findRootMeanSquaredError(visits, predictions) {
  return Math.sqrt(average(visits.map((visit, index) => (visit.minutes - predictions[index]) ** 2)));
}

/** In how many sessions the first method has the smaller average error. */
export function countSessionsWon(visits, predictions, otherPredictions) {
  const differences = new Map();
  visits.forEach(({ session, minutes }, index) => {
    const difference = Math.abs(minutes - predictions[index]) - Math.abs(minutes - otherPredictions[index]);
    differences.set(session, (differences.get(session) ?? 0) + difference);
  });
  const won = [...differences.values()].filter((difference) => difference < 0).length;
  return { won, sessions: differences.size };
}

function average(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
}
