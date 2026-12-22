/** A wait in steps of 5 minutes, such as '30 min'. A longer guess is kinder than a short one. */
export function formatWait(minutes) {
  if (minutes <= 0) return 'No wait';
  return `${Math.ceil(minutes / 5) * 5} min`;
}
