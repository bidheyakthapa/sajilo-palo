const PREFIX = 'visit-notes-';

/*
 * What a doctor has typed so far, so that a reload does not lose it. It stays in this tab only,
 * and never longer than the visit, because others may use the same computer.
 */

export function keepNotes(values) {
  sessionStorage.setItem(PREFIX + values.stopId, JSON.stringify(values));
}

/** The notes of one visit, or null. */
export function readNotes(stopId) {
  return JSON.parse(sessionStorage.getItem(PREFIX + stopId));
}

/** Forgets the notes of every visit, except the one that is still open. */
export function forgetNotes(openStopId = null) {
  for (const key of Object.keys(sessionStorage)) {
    if (key.startsWith(PREFIX) && key !== PREFIX + openStopId) sessionStorage.removeItem(key);
  }
}
