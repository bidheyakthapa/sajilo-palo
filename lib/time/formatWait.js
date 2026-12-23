/** A wait in steps of 5 minutes. A longer guess is kinder than a short one. */
export function roundWait(minutes) {
  return Math.max(0, Math.ceil(minutes / 5) * 5);
}

/** The same in words, such as '30 min'. */
export function formatWait(minutes) {
  return roundWait(minutes) === 0 ? 'No wait' : `${roundWait(minutes)} min`;
}
