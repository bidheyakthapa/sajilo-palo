import { MINUTE } from '../../lib/algorithms/rules.js';
import { plan } from './events.js';
import { OPENS_AT } from './hospital.js';
import { joinLine } from './joinLine.js';
import { openStations } from './stations.js';
import { callIfFree } from './visits.js';

/**
 * Plays one made-up day from morning to evening, as the real hospital would.
 *
 * It does not share code with playDepartment.js, except the queue rules. This
 * day is used to check the waiting time, and a mistake in shared code would
 * make both sides wrong together, so the check would still pass.
 * @param {ReturnType<import('./makeDay.js').makeDay>} day
 * @param {import('./methods.js').Method} method
 * @param {{ time: number, look: (hospital: object) => void }[]} [visitors] Each looks once
 * @returns {object[]} Every stop at a doctor, with its call times and start time
 */
export function playDay(day, method, visitors = []) {
  const hospital = {
    day,
    method,
    now: 0,
    events: [],
    stations: openStations(day.hasBookings),
    withoutStation: [],
    notArrived: new Set(day.patients.filter((patient) => patient.appointmentAt !== null)),
    paying: new Set(),
    atLab: new Map(),
    walkInsSoFar: 0,
    stops: [],
  };
  planDay(hospital, visitors);

  while (hospital.events.length > 0) {
    const event = hospital.events.shift();
    hospital.now = event.time;
    event.happen();
    for (const station of hospital.stations) callIfFree(hospital, station);
  }
  return hospital.stops;
}

function planDay(hospital, visitors) {
  for (const patient of hospital.day.patients) {
    if (patient.checksInAt < Infinity) {
      plan(hospital, patient.checksInAt, () => checkIn(hospital, patient));
    }
  }
  // Nothing happens at these moments, but a free doctor looks at the line and the clock again.
  const breaks = hospital.stations.flatMap((station) => station.breaks);
  for (const { startsAt } of [{ startsAt: OPENS_AT }, ...breaks]) {
    plan(hospital, startsAt, () => {});
  }
  for (const { time, look } of visitors) plan(hospital, time, () => look(hospital));
}

function checkIn(hospital, patient) {
  hospital.notArrived.delete(patient);
  hospital.paying.add(patient);
  plan(hospital, hospital.now + patient.paymentMinutes * MINUTE, () => {
    hospital.paying.delete(patient);
    const { kind, appointmentAt, isPriority } = patient;
    joinLine(hospital, patient, 0, { kind, appointmentAt, isPriority, arrivedAt: patient.checksInAt });
  });
}
