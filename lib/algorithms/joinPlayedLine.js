import { chooseStation, isStillHere } from './leastWork.js';
import { calculateDueAt, calculateSortTime, canMoveToAnotherDoctor } from './sortTime.js';

/**
 * Lets someone join a doctor's line while a day is being played. It follows joinDoctorLine and
 * findDoctorOfVisit, which do the same in the real hospital.
 * Whoever finds no doctor joins no line. They must choose another day, so nobody waits for them.
 * @param {{ doctors: import('./playDoctor.js').PlayedDoctor[], rules: import('./types.js').Rules }} day
 * @param {import('./expectedPeople.js').ExpectedPerson} person
 * @param {number} time
 */
export function joinPlayedLine(day, person, time) {
  const { arrival, stationId, predictedMinutes, mayNeedLab, hasCheckedIn } = person;
  const patient = {
    sortTime: calculateSortTime(arrival, day.rules),
    dueAt: calculateDueAt(arrival, day.rules),
    canMove: canMoveToAnotherDoctor(arrival, day.rules),
    predictedMinutes,
    mayNeedLab,
  };
  const here = day.doctors.filter((doctor) => isStillHere(doctor, time));
  const ownDoctor = patient.canMove ? undefined : findDoctorOfVisit(here, arrival, stationId);
  if (ownDoctor === undefined && needsOwnDoctor(arrival)) return;

  const doctor = ownDoctor ?? chooseStation(patient, here, time, { canRunLate: hasCheckedIn });
  doctor?.waiting.push(patient);
}

/** A follow-up, or someone with a report, sees nobody else. A booking is for any doctor. */
function needsOwnDoctor({ kind }) {
  return kind === 'follow_up' || kind === 'lab_return';
}

function findDoctorOfVisit(here, arrival, stationId) {
  const ownDoctor = here.find(({ id }) => id === stationId);
  if (arrival.kind !== 'booking') return ownDoctor;

  // When the doctor is not at work at that time, a booking goes to whoever takes them today.
  const standIn = here.find(({ isOnBookingDuty }) => isOnBookingDuty);
  return [ownDoctor, standIn].find((doctor) => doctor && isAtWork(doctor, arrival.appointmentAt));
}

function isAtWork({ startsAt, endsAt }, time) {
  return (startsAt === null || startsAt <= time) && (endsAt === null || time < endsAt);
}
