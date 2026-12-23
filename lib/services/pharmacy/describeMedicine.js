import { capitalize } from '@/lib/capitalize';
import { joinWithAnd } from '@/lib/joinWithAnd';

// One of these is enough for all the days. The others are counted for each time of day.
const LASTS_FOR_ALL_DAYS = 'bottle';

/** How much the pharmacist hands over, such as '9 tablets' or '1 bottle'. */
export function describeAmount({ unit, days, ...medicine }) {
  const count = unit === LASTS_FOR_ALL_DAYS ? 1 : timesOf(medicine).length * days;
  return countOf(count, unit);
}

/** When to take it, such as 'Morning and night, after food, for 3 days'. */
export function describeWhen({ howToTake, days, ...medicine }) {
  const parts = [joinWithAnd(timesOf(medicine)), howToTake, `for ${countOf(days, 'day')}`];
  return capitalize(parts.filter(Boolean).join(', '));
}

/** One dose for the patient, such as '1 tablet after food, for 3 days'. */
export function describeDose({ unit, howToTake, days }) {
  const amount = unit === LASTS_FOR_ALL_DAYS ? '' : `1 ${unit}`;
  const dose = [amount, howToTake].filter(Boolean).join(' ');
  return capitalize([dose, `for ${countOf(days, 'day')}`].filter(Boolean).join(', '));
}

function timesOf({ morning, day, night }) {
  return [morning && 'morning', day && 'day', night && 'night'].filter(Boolean);
}

function countOf(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}
