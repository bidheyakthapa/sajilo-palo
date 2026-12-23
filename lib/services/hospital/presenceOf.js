/**
 * Where a doctor is today, for a new patient who thinks of coming. The rows and the title of the
 * hospital page both ask this, so they always agree. `clock` is the time now, such as '10:41:00'.
 * After their hours, doctors are 'gone_home' even if they still see the last people in their line,
 * because a walk-in can no longer join it. Only someone with a booking who comes late still can.
 * @returns {'on_leave'|'day_off'|'left_early'|'coming'|'here'|'gone_home'}
 */
export function presenceOf({ isOnLeave, startsAt, endsAt, isOpen }, clock) {
  if (isOnLeave) return 'on_leave';
  if (startsAt === null) return 'day_off';
  if (!isOpen) return 'left_early';
  if (clock < startsAt) return 'coming';
  return clock < endsAt ? 'here' : 'gone_home';
}
