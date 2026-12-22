/**
 * Picks who a station should call next: due appointments first, then the
 * earliest sort time.
 * @param {import('./types.js').WaitingPatient[]} line
 * @param {number} now
 * @returns {import('./types.js').WaitingPatient|null}
 */
export function pickNextPatient(line, now) {
  const duePatients = line.filter((patient) => isDue(patient, now));
  return findEarliest(duePatients.length > 0 ? duePatients : line);
}

/**
 * Picks who a station with an empty line should take from the other stations
 * in its department. This is work stealing.
 * @param {import('./types.js').WaitingPatient[]} waitingElsewhere Includes patients with no station yet
 * @param {number} now
 * @returns {import('./types.js').WaitingPatient|null}
 */
export function pickPatientToTake(waitingElsewhere, now) {
  const movable = waitingElsewhere.filter((patient) => patient.canMove);
  return pickNextPatient(movable, now);
}

function isDue(patient, now) {
  return patient.dueAt !== null && patient.dueAt <= now;
}

function findEarliest(patients) {
  let earliest = null;
  for (const patient of patients) {
    if (earliest === null || patient.sortTime < earliest.sortTime) earliest = patient;
  }
  return earliest;
}
