import { moveBackAfterMiss } from '../../lib/algorithms/missedTurn.js';
import { pickNextPatient, pickPatientToTake } from '../../lib/algorithms/pickNext.js';
import { MINUTE, STARTING_RULES } from '../../lib/algorithms/rules.js';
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

function getLine(hospital, station) {
  const { method, withoutStation } = hospital;
  if (method.hasSharedLine) return [...station.waiting, ...withoutStation];
  if (!method.alwaysHelps) return station.waiting;
  return [...station.waiting, ...listOthers(hospital, station).filter(({ canMove }) => canMove)];
}

function takeWalkIn(hospital, station) {
  return pickPatientToTake(listOthers(hospital, station), hospital.now);
}

function listOthers({ stations, withoutStation }, station) {
  const others = stations.filter((other) => other !== station);
  return [...others.flatMap(({ waiting }) => waiting), ...withoutStation];
}

function call(hospital, station, person) {
  const { stop } = person;
  for (const line of [hospital.withoutStation, ...hospital.stations.map(({ waiting }) => waiting)]) {
    if (line.includes(person)) line.splice(line.indexOf(person), 1);
  }
  station.currentPatient = { startedAt: null, predictedMinutes: person.predictedMinutes, stop };
  stop.calls.push(hospital.now);
  stop.stationId = station.id;

  if (stop.calls.length <= stop.visit.missedCalls) {
    const giveUpAt = hospital.now + STARTING_RULES.minutesToCome * MINUTE;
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
