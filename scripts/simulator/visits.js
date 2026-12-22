import { moveBackAfterMiss } from '../../lib/algorithms/missedTurn.js';
import { pickNextPatient, pickPatientToTake } from '../../lib/algorithms/pickNext.js';
import { MINUTE, MINUTES_TO_COME } from '../../lib/algorithms/rules.js';
import { plan } from './events.js';
import { joinLine } from './joinLine.js';
import { startDueBreak } from './stations.js';

/**
 * Calls the next patient, if the doctor is free and not on a break.
 * @param {object} hospital
 * @param {object} station
 */
export function callIfFree(hospital, station) {
  const { method, now } = hospital;
  if (station.currentPatient !== null) return;
  if (startDueBreak(station, now)) plan(hospital, station.onBreakUntil, () => {});
  if (now < station.onBreakUntil) return;

  const person = pickNextPatient(getLine(hospital, station), now)
    ?? (method.freeDoctorTakesWalkIns ? takeWalkIn(hospital, station) : null);
  if (person !== null) call(hospital, station, person);
}

function getLine({ method, withoutStation }, station) {
  return method.hasSharedLine ? [...station.waiting, ...withoutStation] : station.waiting;
}

function takeWalkIn({ stations, withoutStation, now }, station) {
  const others = stations.filter((other) => other !== station);
  return pickPatientToTake([...others.flatMap(({ waiting }) => waiting), ...withoutStation], now);
}

function call(hospital, station, person) {
  const { stop } = person;
  for (const line of [hospital.withoutStation, ...hospital.stations.map(({ waiting }) => waiting)]) {
    if (line.includes(person)) line.splice(line.indexOf(person), 1);
  }
  station.currentPatient = { startedAt: null, predictedMinutes: person.predictedMinutes, stop };
  stop.calls.push(hospital.now);

  if (stop.calls.length <= stop.visit.missedCalls) {
    const giveUpAt = hospital.now + MINUTES_TO_COME * MINUTE;
    plan(hospital, giveUpAt, () => missCall(hospital, station, person));
    return;
  }
  const comesAt = hospital.now + stop.visit.walkingMinutes * MINUTE;
  plan(hospital, comesAt, () => startVisit(hospital, station, stop));
}

function missCall(hospital, station, person) {
  station.currentPatient = null;
  if (person.stop.calls.length > 1) return;

  const isInSharedLine = hospital.method.hasSharedLine && person.canMove;
  const line = isInSharedLine ? hospital.withoutStation : station.waiting;
  line.push(moveBackAfterMiss(person, getLine(hospital, station), hospital.now));
}

function startVisit(hospital, station, stop) {
  stop.startedAt = hospital.now;
  station.currentPatient.startedAt = hospital.now;
  const minutes = stop.visit.minutes * hospital.day.paces[station.id - 1];
  plan(hospital, hospital.now + minutes * MINUTE, () => finishVisit(hospital, station, stop));
}

function finishVisit(hospital, station, { patient, isLabReturn }) {
  station.currentPatient = null;
  if (patient.labMinutes === null || isLabReturn) return;

  hospital.atLab.set(patient, { leftDoctorAt: hospital.now, stationId: station.id });
  plan(hospital, hospital.now + patient.labMinutes * MINUTE, () => {
    hospital.atLab.delete(patient);
    const arrival = { kind: 'lab_return', appointmentAt: null, isPriority: patient.isPriority };
    const samePatient = { ...patient, doctorId: station.id };
    joinLine(hospital, samePatient, 1, { ...arrival, arrivedAt: hospital.now });
  });
}
