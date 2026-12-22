/** How many minutes a prediction is wrong by, on average. */
export function findAverageError(visits, predictions) {
  return average(visits.map((visit, index) => Math.abs(visit.minutes - predictions[index])));
}

/** Like the average error, but big mistakes count for more. */
export function findRootMeanSquaredError(visits, predictions) {
  return Math.sqrt(average(visits.map((visit, index) => (visit.minutes - predictions[index]) ** 2)));
}

function average(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
}
