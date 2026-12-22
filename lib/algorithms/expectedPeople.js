import { drawMinutesToNextArrival, pickOne } from './randomPicks.js';
import { MINUTE } from './rules.js';

/**
 * Someone who may join a doctor's line later today, in one play of the day.
 * @typedef {object} ExpectedPerson
 * @property {number} joinsAt
 * @property {import('./types.js').Arrival} arrival
 * @property {number|null} stationId Empty when any doctor will do
 * @property {number} predictedMinutes
 * @property {boolean} mayNeedLab
 * @property {boolean} hasCheckedIn False for a walk-in who is not in the hospital yet
 */

/**
 * Makes one random guess at who will still join, and when. The earliest comes first.
 * @param {import('./types.js').Department} department With `minutesLeft` added
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @param {() => number} random
 * @returns {ExpectedPerson[]}
 */
export function drawExpectedPeople(department, past, now, random) {
  const drawTime = ({ minutesLeft }) => now + pickOne(minutesLeft, random) * MINUTE;
  const people = [
    ...department.paying.map((patient) => makePayingPerson(patient, drawTime(patient))),
    ...department.atLab.map((patient) => makeLabReturn(patient, drawTime(patient))),
    ...department.appointments.map((patient) =>
      makeAppointmentPerson(patient, drawTime(patient), pickOne(past.paymentMinutes, random)),
    ),
    ...drawNewWalkIns(past, now, random),
  ];
  return people.filter((person) => person.joinsAt < Infinity).sort(byJoinTime);
}

/** Puts the person who joins first at the front. */
export function byJoinTime(a, b) {
  return a.joinsAt - b.joinsAt;
}

function makePayingPerson({ arrival, stationId, predictedMinutes }, joinsAt) {
  return { joinsAt, arrival, stationId, predictedMinutes, mayNeedLab: true, hasCheckedIn: true };
}

/**
 * A patient who comes back to the same doctor with a report.
 * @param {{ stationId: number, predictedMinutes: number, isPriority: boolean }} patient
 * @param {number} joinsAt
 * @returns {ExpectedPerson}
 */
export function makeLabReturn({ stationId, predictedMinutes, isPriority }, joinsAt) {
  const arrival = { kind: 'lab_return', arrivedAt: joinsAt, appointmentAt: null, isPriority };
  return { joinsAt, arrival, stationId, predictedMinutes, mayNeedLab: false, hasCheckedIn: true };
}

function makeAppointmentPerson(patient, arrivedAt, paymentMinutes) {
  const { kind, appointmentAt, stationId, predictedMinutes, isPriority } = patient;
  const minutesBeforeLine = kind === 'booking' ? paymentMinutes : 0;
  return {
    joinsAt: arrivedAt + minutesBeforeLine * MINUTE,
    arrival: { kind, arrivedAt, appointmentAt, isPriority },
    stationId,
    predictedMinutes,
    mayNeedLab: true,
    hasCheckedIn: true,
  };
}

function drawNewWalkIns(past, now, random) {
  return past.walkIns.flatMap(({ startsAt, endsAt, perHour }) => {
    const people = [];
    let arrivedAt = Math.max(startsAt, now);
    while (perHour > 0) {
      arrivedAt += drawMinutesToNextArrival(perHour, random) * MINUTE;
      if (arrivedAt >= endsAt) break;
      people.push(makeNewWalkIn(arrivedAt, past, random));
    }
    return people;
  });
}

function makeNewWalkIn(arrivedAt, past, random) {
  const isPriority = random() < past.priorityShare;
  return {
    joinsAt: arrivedAt + pickOne(past.paymentMinutes, random) * MINUTE,
    arrival: { kind: 'walk_in', arrivedAt, appointmentAt: null, isPriority },
    stationId: null,
    predictedMinutes: past.newVisitMinutes,
    mayNeedLab: true,
    hasCheckedIn: false,
  };
}
