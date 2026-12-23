import { formatTime } from '@/lib/time/clock';

/**
 * The big words on a waiting patient's phone, such as '11:15 to 11:30'. `expected` comes from
 * estimateTurn, where an empty `from` or `to` means now.
 */
export function describeExpected({ from, to }) {
  if (to === null) return 'Now';
  return `${from === null ? 'Now' : formatTime(from)} to ${formatTime(to)}`;
}
