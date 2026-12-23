export const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

const SHORTEST_RANGE = 3;

/** [0, 1, 2, 3] gives 'Sunday to Wednesday', and [0, 2, 4] gives 'Sunday, Tuesday, Thursday'. */
export function describeWeekdays(weekdays) {
  const names = weekdays.map((weekday) => WEEKDAYS[weekday]);
  const hasNoGap = weekdays.at(-1) - weekdays[0] === weekdays.length - 1;
  if (hasNoGap && names.length >= SHORTEST_RANGE) return `${names[0]} to ${names.at(-1)}`;
  return names.join(', ');
}
