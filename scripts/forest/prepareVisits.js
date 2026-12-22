/**
 * Adds `pastAverage`: how long this patient's earlier visits took, on average.
 * It is 0 when they have none, so a tree can tell the two apart.
 * @param {object[]} visits Oldest first, with no patient twice in one session
 */
export function addPastAverages(visits) {
  const earlierVisits = new Map();
  return visits.map((visit) => {
    const earlier = earlierVisits.get(visit.patient) ?? { count: 0, sum: 0 };
    earlierVisits.set(visit.patient, { count: earlier.count + 1, sum: earlier.sum + visit.minutes });
    return { ...visit, pastAverage: earlier.count === 0 ? 0 : earlier.sum / earlier.count };
  });
}

/**
 * Splits by session: the earlier ones to learn from, the later ones to test on.
 * A random split would let the forest learn from the future.
 */
export function splitBySession(visits, shareToTrain) {
  const sessions = [...new Set(visits.map((visit) => visit.session))].sort((a, b) => a - b);
  const lastToTrain = sessions[Math.floor(sessions.length * shareToTrain) - 1];
  return {
    train: visits.filter((visit) => visit.session <= lastToTrain),
    test: visits.filter((visit) => visit.session > lastToTrain),
  };
}
