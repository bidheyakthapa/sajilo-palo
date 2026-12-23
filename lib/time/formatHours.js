/** Turns a time of day from the database, such as '14:00:00', into '2:00'. */
export function formatClock(clock) {
  const [hours, minutes] = clock.split(':');
  return `${Number(hours) % 12 || 12}:${minutes}`;
}

/** '10:00 to 2:00' */
export function formatHours({ startsAt, endsAt }) {
  return `${formatClock(startsAt)} to ${formatClock(endsAt)}`;
}
