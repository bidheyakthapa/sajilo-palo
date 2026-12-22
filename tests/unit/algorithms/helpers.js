import { calculateDueAt, calculateSortTime, canMoveToAnotherDoctor } from '../../../lib/algorithms/sortTime.js';

/** Turns '10:15' into the time the algorithms use. */
export function at(clock) {
  return new Date(`2026-01-05T${clock}:00+05:45`).getTime();
}

/** A waiting patient. Give only the parts that matter to the test. */
export function makePatient(details) {
  return { id: 1, sortTime: at('10:00'), dueAt: null, predictedMinutes: 10, canMove: true, ...details };
}

/** A waiting patient whose place is worked out by the real sorting rules. */
export function makeArrival(id, details) {
  const arrival = { kind: 'walk_in', appointmentAt: null, isPriority: false, ...details };
  return makePatient({
    id,
    sortTime: calculateSortTime(arrival),
    dueAt: calculateDueAt(arrival),
    canMove: canMoveToAnotherDoctor(arrival),
  });
}

/** People waiting whose visits take these many minutes. */
export function makeLine(...minutes) {
  return minutes.map((predictedMinutes, index) => makePatient({ id: index + 1, predictedMinutes }));
}

/** An open station with nobody in it. Give only the parts that matter to the test. */
export function makeStation(details) {
  return {
    id: 1,
    isOpen: true,
    worksToday: true,
    startsAt: null,
    endsAt: null,
    isOnLeave: false,
    isOnBookingDuty: false,
    breaks: [],
    currentPatient: null,
    waiting: [],
    ...details,
  };
}
