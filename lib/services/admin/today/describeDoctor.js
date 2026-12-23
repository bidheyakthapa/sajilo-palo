import { isStillHere, minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { DEFAULT_VISIT_MINUTES } from '@/lib/algorithms/rules';
import { formatTime } from '@/lib/time/clock';

/**
 * One row of the doctors on the Today page. `station` comes from findStations and has the name
 * and status. `inLine` is the same doctor from readDepartmentLine, with the line.
 */
export function describeDoctor(departmentName, station, inLine, time) {
  const isHere = isStillHere(inLine, time);
  const status = describeStatus(station, isHere, time);
  return {
    id: station.id,
    name: station.name,
    departmentName,
    takesBookings: inLine.isOnBookingDuty,
    waitMinutes: isHere ? findWait(inLine, time) : null,
    status,
    isOpen: status === 'Open',
  };
}

// A doctor whose hours are over has gone home only when no patient is left.
function describeStatus({ isOnLeave, status, statusUntil, startsAt }, isHere, time) {
  if (isOnLeave) return 'On leave';
  if (status === 'closed') return 'Gone home';
  if (status !== 'open') return describeBreak(status, statusUntil, time);
  if (time < startsAt.getTime()) return `From ${formatTime(startsAt)}`;
  return isHere ? 'Open' : 'Gone home';
}

// A pause that runs over counts as a break. Only the doctor can end it.
function describeBreak(status, statusUntil, time) {
  if (statusUntil.getTime() <= time) return 'On a break';
  return `${status === 'paused' ? 'Paused' : 'On a break'} until ${formatTime(statusUntil)}`;
}

/** The minutes until the turn of a new patient in this doctor's line. */
function findWait(inLine, time) {
  const next = { sortTime: time, dueAt: null, predictedMinutes: DEFAULT_VISIT_MINUTES.new };
  return Math.round(minutesUntilTurn(next, inLine, time));
}
