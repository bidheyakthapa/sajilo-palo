import { chooseBookingDoctor } from '@/lib/algorithms/bookingDoctor';
import { dateInNepal } from '@/lib/time/clock';
import { findPlannedBreaks, findStations } from '@/lib/repositories/stations';
import { findOpenStops } from '@/lib/repositories/stops';

/**
 * Reads a whole department in the shape that lib/algorithms/types.js describes.
 * `stations` holds every station with its own line. `withoutStation` holds the
 * people who are waiting for any station to become free.
 * @param {number} now Milliseconds, the same number that the queue rules take
 */
export async function readDepartmentLine(db, departmentId, now) {
  // The queue rules would quietly answer NaN for a Date, so stop here instead.
  if (typeof now !== 'number') throw new Error('Give the time as now().getTime()');

  const today = dateInNepal(now);
  const stations = await findStations(db, departmentId, today);
  const plannedBreaks = await findPlannedBreaks(db, departmentId, today);
  const stops = await findOpenStops(db, departmentId);
  const bookingDoctorId = findBookingDoctorId(stations);

  return {
    stations: stations.map((station) => ({
      ...toStation(station, plannedBreaks, stops, now),
      isOnBookingDuty: station.id === bookingDoctorId,
    })),
    withoutStation: stops.filter((stop) => stop.stationId === null).map(toWaitingPatient),
  };
}

function toStation(station, plannedBreaks, stops, now) {
  const itsStops = stops.filter((stop) => stop.stationId === station.id);
  const current = itsStops.find((stop) => stop.status !== 'waiting');

  return {
    id: station.id,
    isOpen: station.status !== 'closed',
    worksToday: station.worksToday,
    startsAt: findRealStart(station),
    endsAt: toMilliseconds(station.endsAt),
    isOnLeave: station.isOnLeave,
    breaks: findBreaksLeft(station, plannedBreaks, now),
    currentPatient: current ? toCurrentPatient(current) : null,
    waiting: itsStops.filter((stop) => stop.status === 'waiting').map(toWaitingPatient),
  };
}

/** Whoever takes the bookings today. When the usual doctor is on leave, someone else does. */
export function findBookingDoctorId(stations) {
  return chooseBookingDoctor(
    stations.map(({ id, isUsualBookingDoctor, worksToday, isOnLeave, startsAt, endsAt }) => ({
      id,
      isUsual: isUsualBookingDoctor,
      isAtWork: worksToday && !isOnLeave,
      startsAt,
      endsAt,
    })),
  );
}

// A doctor who called someone before the planned time has already started.
function findRealStart({ startsAt, firstCallAt }) {
  if (startsAt === null) return null;
  const startedEarly = firstCallAt !== null && firstCallAt < startsAt;
  return toMilliseconds(startedEarly ? firstCallAt : startsAt);
}

function findBreaksLeft(station, plannedBreaks, now) {
  const itsBreaks = plannedBreaks
    .filter((planned) => planned.stationId === station.id)
    .map(({ startsAt, endsAt }) => ({ startsAt: startsAt.getTime(), endsAt: endsAt.getTime() }));
  const isAway = station.status === 'paused' || station.status === 'break';
  if (!isAway) return itsBreaks.filter((planned) => planned.endsAt > now);

  // The break they are on replaces a planned one that has begun, so no minutes count twice.
  const currentBreak = { startsAt: now, endsAt: station.statusUntil.getTime() };
  return [currentBreak, ...itsBreaks.filter((planned) => planned.startsAt > now)];
}

function toCurrentPatient({ startedAt, predictedMinutes, mayNeedLab }) {
  return { startedAt: toMilliseconds(startedAt), predictedMinutes, mayNeedLab };
}

function toWaitingPatient(stop) {
  const { id, sortTime, dueAt, predictedMinutes, canMove, hasMissed, mayNeedLab } = stop;
  return {
    id,
    sortTime: sortTime.getTime(),
    dueAt: toMilliseconds(dueAt),
    predictedMinutes,
    canMove,
    hasMissed,
    mayNeedLab,
  };
}

function toMilliseconds(time) {
  return time === null ? null : time.getTime();
}
