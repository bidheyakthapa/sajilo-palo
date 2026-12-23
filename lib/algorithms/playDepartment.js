import { byJoinTime, drawExpectedPeople, makeLabReturn } from './expectedPeople.js';
import { chooseStation } from './leastWork.js';
import { moveBackAfterMiss } from './missedTurn.js';
import { pickNextPatient, pickPatientToTake } from './pickNext.js';
import { isFree, prepareDoctor } from './playDoctor.js';
import { pickOne } from './randomPicks.js';
import { MINUTE, STARTING_RULES } from './rules.js';
import { calculateDueAt, calculateSortTime, canMoveToAnotherDoctor } from './sortTime.js';

/**
 * Plays the rest of the day once, with the real calling rules and random luck,
 * until everyone who is waiting now has had their turn.
 * @param {import('./types.js').Department} department With `minutesLeft` added
 * @param {import('./types.js').PastFacts} past
 * @param {number} now
 * @param {() => number} random
 * @returns {Map<number, number>} When each waiting patient's visit starts, by stop id
 */
export function playDepartment(department, past, now, random) {
  const day = {
    rules: department.rules ?? STARTING_RULES,
    past,
    random,
    doctors: department.stations.map((station) => prepareDoctor(station, past, now, random)),
    withoutDoctor: [...department.waitingWithoutStation],
    expected: drawExpectedPeople(department, past, now, random),
    startTimes: new Map(),
  };
  const peopleWaiting = countWaiting(day);

  for (let time = now; time < Infinity; time = findNextMoment(day, time)) {
    finishVisits(day, time);
    while (day.expected[0]?.joinsAt <= time) joinLine(day, day.expected.shift(), time);
    for (const doctor of day.doctors) {
      if (isFree(doctor, time)) callNext(day, doctor, time);
    }
    if (day.startTimes.size === peopleWaiting) break;
  }
  return day.startTimes;
}

function countWaiting({ doctors, withoutDoctor }) {
  return doctors.reduce((sum, doctor) => sum + doctor.waiting.length, withoutDoctor.length);
}

function findNextMoment({ doctors, expected }, time) {
  const freeTimes = doctors.map((doctor) => doctor.freeAt).filter((freeAt) => freeAt > time);
  return Math.min(expected[0]?.joinsAt ?? Infinity, ...freeTimes);
}

function finishVisits(day, time) {
  for (const doctor of day.doctors) {
    if (doctor.currentPatient === null || doctor.freeAt > time) continue;
    if (doctor.currentPatient.mayNeedLab && day.random() < day.past.labShare) {
      sendToLab(day, doctor, time);
    }
    doctor.currentPatient = null;
  }
}

function sendToLab(day, doctor, time) {
  const comesBackAt = time + pickOne(day.past.labMinutes, day.random) * MINUTE;
  const patient = { stationId: doctor.id, predictedMinutes: day.past.returnVisitMinutes, isPriority: false };
  day.expected.push(makeLabReturn(patient, comesBackAt));
  day.expected.sort(byJoinTime);
}

function joinLine(day, person, time) {
  const { arrival, stationId, predictedMinutes, mayNeedLab, hasCheckedIn } = person;
  const patient = {
    sortTime: calculateSortTime(arrival, day.rules),
    dueAt: calculateDueAt(arrival, day.rules),
    canMove: canMoveToAnotherDoctor(arrival, day.rules),
    predictedMinutes,
    mayNeedLab,
  };
  // Someone sent from another department has no doctor of their own here yet.
  const doctor = patient.canMove || stationId === null
    ? chooseStation(patient, day.doctors, time, { canRunLate: hasCheckedIn })
    : day.doctors.find(({ id }) => id === stationId);

  if (doctor) doctor.waiting.push(patient);
  else if (hasCheckedIn) day.withoutDoctor.push({ ...patient, canMove: true });
}

function callNext(day, doctor, time) {
  const patient = pickNextPatient(findLine(day, doctor), time) ?? takePatient(day, doctor, time);
  if (patient === null) return;
  leaveLine(day, patient);

  // Their turn is their first call, even in a play where they miss it. The range
  // answers "when should I be here", so it must not move because they might be away.
  const startsAt = time + pickOne(day.past.walkingMinutes, day.random) * MINUTE;
  if (patient.id !== undefined && !day.startTimes.has(patient.id)) {
    day.startTimes.set(patient.id, startsAt);
  }

  if (day.random() < day.past.missedCallShare) {
    missCall(day, doctor, patient, time);
    return;
  }
  const minutes = patient.predictedMinutes * pickOne(day.past.visitRatios, day.random);
  doctor.currentPatient = { ...patient, startedAt: startsAt };
  doctor.freeAt = startsAt + minutes * MINUTE;
}

// People with no doctor yet are in every doctor's line.
function findLine({ withoutDoctor }, doctor) {
  return withoutDoctor.length === 0 ? doctor.waiting : [...doctor.waiting, ...withoutDoctor];
}

function takePatient({ doctors }, doctor, time) {
  const others = doctors.filter((other) => other !== doctor);
  return pickPatientToTake(others.flatMap(({ waiting }) => waiting), time);
}

function leaveLine(day, patient) {
  const isSomeoneElse = (person) => person !== patient;
  day.withoutDoctor = day.withoutDoctor.filter(isSomeoneElse);
  for (const doctor of day.doctors) doctor.waiting = doctor.waiting.filter(isSomeoneElse);
}

function missCall(day, doctor, patient, time) {
  doctor.freeAt = time + day.rules.minutesToCome * MINUTE;
  if (patient.hasMissed) return;
  const missed = { ...patient, hasMissed: true };
  doctor.waiting.push(moveBackAfterMiss(missed, findLine(day, doctor), time, day.rules));
}
