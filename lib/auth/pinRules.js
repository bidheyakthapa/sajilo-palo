const MAX_WRONG_PINS = 5;
const WAIT_MINUTES = 5;
const MINUTE = 60 * 1000;

/** How many minutes this staff member must still wait. 0 means they may try now. */
export function minutesToWait({ lockedUntil }, now) {
  if (!lockedUntil || lockedUntil <= now) return 0;
  return Math.ceil((lockedUntil - now) / MINUTE);
}

/**
 * What to save after a wrong PIN. The fifth one starts the wait, and
 * sets the count back to 0, so there are five new tries after it.
 */
export function afterWrongPin({ wrongPins }, now) {
  if (wrongPins + 1 < MAX_WRONG_PINS) return { wrongPins: wrongPins + 1, lockedUntil: null };
  return { wrongPins: 0, lockedUntil: new Date(now.getTime() + WAIT_MINUTES * MINUTE) };
}
