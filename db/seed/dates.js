const MINUTE = 60 * 1000;

/** '2026-12-22' and 7 give '2026-12-29'. */
export function addDays(date, days) {
  const result = new Date(`${date}T00:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

/** 0 for Sunday to 6 for Saturday. */
export function weekdayOf(date) {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** '2026-12-22' and '10:45' give that moment in Nepal. */
export function timeInNepal(date, clock) {
  return new Date(`${date}T${clock}:00+05:45`);
}

export function minutesBefore(time, minutes) {
  return new Date(time.getTime() - minutes * MINUTE);
}
