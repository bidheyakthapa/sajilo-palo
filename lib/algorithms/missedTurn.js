import { isDue } from './pickNext.js';
import { PLACES_BACK_AFTER_MISS } from './rules.js';

/**
 * Moves a patient who did not come when called to just behind the next two
 * people, or to the end if fewer are waiting.
 * @param {import('./types.js').WaitingPatient} patient
 * @param {import('./types.js').WaitingPatient[]} others Everyone else in the same line
 * @param {number} now
 * @returns {import('./types.js').WaitingPatient}
 */
export function moveBackAfterMiss(patient, others, now) {
  return { ...patient, sortTime: findSortTimeAfterMiss(patient, others, now), dueAt: null };
}

function findSortTimeAfterMiss(patient, others, now) {
  const notDue = others
    .filter((other) => !isDue(other, now))
    .sort((a, b) => a.sortTime - b.sortTime);

  // Due appointments go first whatever sort time we choose, so each one
  // already counts as a person the patient has moved behind.
  const dueCount = others.length - notDue.length;
  const placesToMove = Math.max(0, PLACES_BACK_AFTER_MISS - dueCount);
  const lastPassed = notDue.slice(0, placesToMove).at(-1);

  if (lastPassed) return lastPassed.sortTime + 1;
  if (notDue.length > 0) return notDue[0].sortTime - 1;
  return patient.sortTime;
}
