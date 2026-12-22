import { pickNextPatient } from './pickNext.js';
import { PLACES_BACK_AFTER_MISS } from './rules.js';

/**
 * Moves a patient who did not come when called to just behind the next two
 * people who would be called, or to the end if fewer are waiting.
 * @param {import('./types.js').WaitingPatient} patient
 * @param {import('./types.js').WaitingPatient[]} others Everyone else in the same line
 * @param {number} now
 * @returns {import('./types.js').WaitingPatient}
 */
export function moveBackAfterMiss(patient, others, now) {
  const personAhead = findPersonToFollow(others, now);
  if (personAhead === null) return patient;

  // Copying the due time too keeps them right behind a person who is due.
  // With the sort time alone, every walk-in would go before them.
  return { ...patient, sortTime: personAhead.sortTime + 1, dueAt: personAhead.dueAt };
}

function findPersonToFollow(others, now) {
  let line = others;
  let personAhead = null;
  for (let place = 0; place < PLACES_BACK_AFTER_MISS && line.length > 0; place += 1) {
    personAhead = pickNextPatient(line, now);
    line = line.filter((person) => person !== personAhead);
  }
  return personAhead;
}
