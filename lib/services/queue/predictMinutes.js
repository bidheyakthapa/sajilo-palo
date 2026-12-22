import { predictVisitMinutes } from '@/lib/algorithms/predict';
import { DEFAULT_VISIT_MINUTES } from '@/lib/algorithms/rules';
import { findPastMinutes } from '@/lib/repositories/pastVisits';

/**
 * How long a stop at one station should take, from its own recent visits.
 * `visitType` is 'new' or 'followUp' at a doctor, and 'payment', 'lab' or 'pharmacy' at a desk.
 * While there is no station yet, nobody knows whose visits to look at, so it is the first guess.
 */
export async function predictMinutes(db, visitType, stationId) {
  const firstGuess = DEFAULT_VISIT_MINUTES[visitType];
  if (stationId === null) return firstGuess;

  const isDoctor = visitType === 'new' || visitType === 'followUp';
  const isFollowUp = isDoctor ? visitType === 'followUp' : null;
  return predictVisitMinutes(await findPastMinutes(db, { stationId, isFollowUp }), firstGuess);
}
