import {
  calculateDueAt,
  calculateSortTime,
  canMoveToAnotherDoctor,
} from '../../lib/algorithms/sortTime.js';

/**
 * Puts a patient in a doctor's line, in the place the real sorting rules give.
 * @param {object} hospital
 * @param {import('./makeDay.js').MadeUpPatient} patient
 * @param {number} visitNumber 0 for the first visit, 1 after the lab
 * @param {import('../../lib/algorithms/types.js').Arrival} arrival
 */
export function joinLine(hospital, patient, visitNumber, arrival) {
  const { method, now, stations } = hospital;
  const visit = patient.visits[visitNumber];
  const dueAt = calculateDueAt(arrival);
  const canMove = canMoveToAnotherDoctor(arrival);
  const stop = {
    id: patient.id * 2 + visitNumber,
    patient,
    visit,
    isLabReturn: visitNumber === 1,
    canWaitFrom: Math.max(arrival.arrivedAt, dueAt ?? 0),
    appointmentAt: dueAt,
    canMove,
    firstStationId: null,
    stationId: null,
    calls: [],
    startedAt: null,
  };
  hospital.stops.push(stop);

  const person = {
    id: stop.id,
    stop,
    sortTime: calculateSortTime(arrival),
    dueAt: method.dueFirst ? dueAt : null,
    canMove,
    predictedMinutes: visit.predictedMinutes,
  };
  const station = canMove
    ? method.choose(person, stations, now, hospital.walkInsSoFar++)
    : stations.find(({ id }) => id === patient.doctorId);
  stop.firstStationId = station?.id ?? null;
  (station?.waiting ?? hospital.withoutStation).push(person);
}
