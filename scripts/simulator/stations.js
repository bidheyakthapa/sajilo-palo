import { MINUTE } from '../../lib/algorithms/rules.js';
import { BOOKING_DOCTOR_ID, BREAKS, DOCTORS_LEAVE_AT, DOCTOR_IDS, OPENS_AT } from './hospital.js';

/** The doctors in the morning, with nobody waiting. */
export function openStations(hasBookings) {
  return DOCTOR_IDS.map((id, index) => ({
    id,
    isOpen: true,
    worksToday: true,
    startsAt: OPENS_AT,
    endsAt: DOCTORS_LEAVE_AT,
    isOnLeave: false,
    isOnBookingDuty: hasBookings && id === BOOKING_DOCTOR_ID,
    breaks: BREAKS[index].map(({ startsAt, minutes }) => ({
      startsAt,
      endsAt: startsAt + minutes * MINUTE,
    })),
    onBreakUntil: OPENS_AT,
    currentPatient: null,
    waiting: [],
  }));
}

/**
 * Begins a free doctor's break if it is time. The break keeps its full length,
 * even when a long visit made it start late.
 * @returns {boolean} True when a break has just begun
 */
export function startDueBreak(station, now) {
  const next = station.breaks.find(({ hasBegun }) => !hasBegun);
  if (next === undefined || next.startsAt > now) return false;

  next.endsAt = now + next.endsAt - next.startsAt;
  next.startsAt = now;
  next.hasBegun = true;
  station.onBreakUntil = next.endsAt;
  return true;
}
