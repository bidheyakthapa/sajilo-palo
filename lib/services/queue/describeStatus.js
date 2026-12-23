import { formatTime } from '@/lib/time/clock';

/**
 * Why a station calls nobody now, in words that follow 'Dr. Sharma is', or null when it is open.
 * A pause that runs over is shown as a break. Only the doctor can end it.
 */
export function describeStatus({ status, statusUntil }, time) {
  if (status === 'open') return null;
  if (status === 'closed') return 'finished for today';
  if (statusUntil.getTime() <= time) return 'on a break';
  const word = status === 'paused' ? 'paused' : 'on a break';
  return `${word} until ${formatTime(statusUntil)}`;
}
