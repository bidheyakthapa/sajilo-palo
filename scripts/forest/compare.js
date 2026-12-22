const REPEATS = 2000;

/**
 * Compares two methods on the same visits. The gain is how many minutes smaller the
 * first method's average error is.
 *
 * The range shows how much of the gain could be luck. It picks whole sessions at random,
 * with repeats, and works out the gain again, 2,000 times. The middle 95% of those gains
 * is the range. Whole sessions are picked because visits on the same morning are alike.
 */
export function compareMethods(visits, predictions, otherPredictions, random) {
  const sessions = addUpSessions(visits, predictions, otherPredictions);

  const gains = [];
  for (let count = 0; count < REPEATS; count += 1) {
    gains.push(findGain(sessions.map(() => sessions[Math.floor(random() * sessions.length)])));
  }
  gains.sort((a, b) => a - b);

  return {
    gain: findGain(sessions),
    lowest: gains[REPEATS * 0.025],
    highest: gains[REPEATS * 0.975 - 1],
    sessionsWon: sessions.filter((session) => session.gain > 0).length,
    sessions: sessions.length,
  };
}

function addUpSessions(visits, predictions, otherPredictions) {
  const sessions = new Map();
  visits.forEach(({ session, minutes }, index) => {
    const total = sessions.get(session) ?? { gain: 0, visits: 0 };
    total.gain += Math.abs(minutes - otherPredictions[index]) - Math.abs(minutes - predictions[index]);
    total.visits += 1;
    sessions.set(session, total);
  });
  return [...sessions.values()];
}

function findGain(sessions) {
  const gain = sessions.reduce((sum, session) => sum + session.gain, 0);
  const visits = sessions.reduce((sum, session) => sum + session.visits, 0);
  return gain / visits;
}
