import { FEWEST_MINUTES_LEFT, MINUTE } from './rules.js';

/**
 * Lists how many minutes something may still take, now that it has already
 * taken a while. Only past cases that took longer than this can be right.
 * @param {number[]} pastMinutes
 * @param {number} minutesSpent
 * @param {number} [whenLongerThanAll] The answer when no past case took this long
 * @returns {number[]} One of these is picked at random in each play
 */
export function listMinutesLeft(pastMinutes, minutesSpent, whenLongerThanAll = FEWEST_MINUTES_LEFT) {
  const longer = pastMinutes.filter((minutes) => minutes > minutesSpent);
  return longer.length === 0 ? [whenLongerThanAll] : longer.map((minutes) => minutes - minutesSpent);
}

/**
 * Adds `minutesLeft` to everyone who is in the middle of something. It is the
 * same in every play, so it is worked out once.
 * @param {import('./types.js').Department} department
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @returns {import('./types.js').Department}
 */
export function addMinutesLeft(department, past, now) {
  const minutesSince = (time) => (now - time) / MINUTE;
  return {
    ...department,
    stations: department.stations.map((station) => ({
      ...station,
      currentPatient: addVisitMinutesLeft(station.currentPatient, past, now),
    })),
    paying: department.paying.map((patient) => ({
      ...patient,
      minutesLeft: listMinutesLeft(past.paymentMinutes, minutesSince(patient.arrival.arrivedAt)),
    })),
    atLab: department.atLab.map((patient) => ({
      ...patient,
      minutesLeft: listMinutesLeft(past.labMinutes, minutesSince(patient.leftDoctorAt)),
    })),
    // Someone later than every past patient is not coming. Past patients who never
    // came count as infinitely late, so the chance of that grows as time passes.
    appointments: department.appointments.map((patient) => ({
      ...patient,
      minutesLeft: listMinutesLeft(
        past.minutesAfterAppointment, minutesSince(patient.appointmentAt), Infinity,
      ),
    })),
  };
}

function addVisitMinutesLeft(currentPatient, past, now) {
  if (currentPatient === null) return null;
  const { startedAt, predictedMinutes } = currentPatient;
  const pastMinutes = past.visitRatios.map((ratio) => ratio * predictedMinutes);
  const minutesSpent = startedAt === null ? 0 : (now - startedAt) / MINUTE;
  return { ...currentPatient, minutesLeft: listMinutesLeft(pastMinutes, minutesSpent) };
}
