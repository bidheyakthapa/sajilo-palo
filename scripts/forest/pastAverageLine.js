import { predictAverageByType } from './averages.js';

/**
 * A straight line: minutes = start + slope x how long this patient's earlier visits
 * took. A patient with no earlier visits gets the average by visit type.
 */
export function predictFromPastAverage(train, test) {
  const { start, slope } = fitLine(train.filter(hasPastVisits));
  const averages = predictAverageByType(train, test);
  return test.map((visit, index) =>
    hasPastVisits(visit) ? start + slope * visit.pastAverage : averages[index],
  );
}

function hasPastVisits(visit) {
  return visit.pastAverage > 0;
}

// The usual least squares line: the one with the smallest total squared error.
function fitLine(visits) {
  const averagePast = average(visits.map((visit) => visit.pastAverage));
  const averageMinutes = average(visits.map((visit) => visit.minutes));

  let together = 0;
  let pastSpread = 0;
  for (const visit of visits) {
    const pastDistance = visit.pastAverage - averagePast;
    together += pastDistance * (visit.minutes - averageMinutes);
    pastSpread += pastDistance ** 2;
  }
  const slope = together / pastSpread;
  return { start: averageMinutes - slope * averagePast, slope };
}

function average(numbers) {
  return numbers.reduce((sum, number) => sum + number, 0) / numbers.length;
}
