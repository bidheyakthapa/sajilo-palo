import { predictVisitMinutes } from '../../lib/algorithms/predict.js';
import { DEFAULT_VISIT_MINUTES } from '../../lib/algorithms/rules.js';

// The simple methods the forest has to beat. Each gives one prediction for every test visit.

/** The same answer for everyone. */
export function predictPlainAverage(train, test) {
  const average = findAverage(train);
  return test.map(() => average);
}

/** One answer for new visits and one for follow-ups. */
export function predictAverageByType(train, test) {
  const newVisits = findAverage(train.filter((visit) => !isFollowUp(visit)));
  const followUps = findAverage(train.filter(isFollowUp));
  return test.map((visit) => (isFollowUp(visit) ? followUps : newVisits));
}

/**
 * The rule our system uses now: the last 30 visits of the same type. It keeps
 * learning during the test, but only from sessions that are already over.
 */
export function predictRecentAverage(train, test) {
  const newestFirst = [...train, ...test].reverse();
  return test.map((visit) => {
    const pastMinutes = newestFirst
      .filter((past) => past.session < visit.session && isFollowUp(past) === isFollowUp(visit))
      .map((past) => past.minutes);
    const { followUp, new: newVisit } = DEFAULT_VISIT_MINUTES;
    return predictVisitMinutes(pastMinutes, isFollowUp(visit) ? followUp : newVisit);
  });
}

function isFollowUp(visit) {
  return visit.visitNumber > 1;
}

function findAverage(visits) {
  return visits.reduce((sum, visit) => sum + visit.minutes, 0) / visits.length;
}
