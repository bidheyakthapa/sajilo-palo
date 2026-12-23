import { pickNextPatient } from './pickNext.js';
import { FEWEST_MINUTES_LEFT, MINUTE } from './rules.js';

/**
 * Least-Work-Left: picks the station where the patient's turn comes soonest.
 * If equal, the one with fewer people waiting, then the lower id.
 * With canRunLate, someone who is in the hospital already still gets a doctor when nobody has
 * enough time left. Doctors who are still here come first, or the patient would find an empty room.
 * @param {import('./types.js').WaitingPatient} patient
 * @param {import('./types.js').Station[]} stations All stations of one department
 * @param {number} now
 * @param {{ canRunLate?: boolean }} [options]
 * @returns {import('./types.js').Station|null} Null when no station can take them
 */
export function chooseStation(patient, stations, now, { canRunLate = false } = {}) {
  const working = stations.filter(isWorking);
  const withTime = working.filter((station) => canFinishInTime(patient, station, now));
  const usable = withTime.length === 0 && canRunLate ? findLateChoices(working, now) : withTime;

  const choices = leaveOutBookingDoctor(usable, now).map((station) => ({
    station,
    minutes: minutesUntilTurn(patient, station, now),
  }));

  choices.sort(
    (a, b) =>
      a.minutes - b.minutes ||
      a.station.waiting.length - b.station.waiting.length ||
      a.station.id - b.station.id,
  );
  return choices[0]?.station ?? null;
}

/**
 * @param {import('./types.js').Station} station
 * @returns {boolean} False when the station cannot call anyone today
 */
export function isWorking(station) {
  return station.isOpen && station.worksToday && !station.isOnLeave;
}

/**
 * Whether a station can still see someone today. After the end of their day, a doctor stays only
 * while they have patients. A desk has no end.
 * @param {import('./types.js').Station} station
 * @param {number} now
 * @returns {boolean}
 */
export function isStillHere(station, now) {
  const hasPatients = station.currentPatient !== null || station.waiting.length > 0;
  return isWorking(station) && (!isPastHours(station, now) || hasPatients);
}

/**
 * Whether a doctor's day is over. A desk has no end.
 * @param {{ endsAt: number|null }} station
 * @param {number} now
 * @returns {boolean}
 */
export function isPastHours({ endsAt }, now) {
  return endsAt !== null && now >= endsAt;
}

function findLateChoices(working, now) {
  const stillHere = working.filter((station) => isStillHere(station, now));
  return stillHere.length > 0 ? stillHere : working;
}

function canFinishInTime(patient, station, now) {
  if (station.endsAt === null) return true;
  const minutesNeeded = minutesUntilTurn(patient, station, now) + patient.predictedMinutes;
  return now + minutesNeeded * MINUTE <= station.endsAt;
}

// The doctor on booking duty is kept for booked patients once another doctor has started.
function leaveOutBookingDoctor(stations, now) {
  const others = stations.filter((station) => !station.isOnBookingDuty);
  return others.some((station) => hasStarted(station, now)) ? others : stations;
}

/**
 * A doctor who begins early has started, even before their planned time.
 * @param {import('./types.js').Station} station
 * @param {number} now
 * @returns {boolean}
 */
export function hasStarted(station, now) {
  const beganEarly = station.currentPatient !== null;
  return station.startsAt === null || station.startsAt <= now || beganEarly;
}

/**
 * The work ahead of a patient who joins this station now. It plays the line
 * forward with the real calling rule until the patient's turn comes.
 * @param {import('./types.js').WaitingPatient} patient Not in the station's line yet
 * @param {import('./types.js').Station} station
 * @param {number} now
 * @returns {number}
 */
export function minutesUntilTurn(patient, station, now) {
  const breaks = [...station.breaks].sort((a, b) => a.startsAt - b.startsAt);
  const opensAt = hasStarted(station, now) ? now : station.startsAt;
  let line = [...station.waiting, patient];
  let time = opensAt + minutesLeft(station.currentPatient, now) * MINUTE;
  let breaksCountedUntil = opensAt;

  while (true) {
    while (breaks.length > 0 && breaks[0].startsAt <= time) {
      const { startsAt, endsAt } = breaks.shift();
      time += Math.max(0, endsAt - Math.max(startsAt, breaksCountedUntil));
      breaksCountedUntil = Math.max(breaksCountedUntil, endsAt);
    }
    const next = pickNextPatient(line, time);
    if (next === patient) return (time - now) / MINUTE;

    time += next.predictedMinutes * MINUTE;
    line = line.filter((person) => person !== next);
  }
}

function minutesLeft(currentPatient, now) {
  if (currentPatient === null) return 0;
  if (currentPatient.startedAt === null) return currentPatient.predictedMinutes;

  const minutesSpent = (now - currentPatient.startedAt) / MINUTE;
  return Math.max(FEWEST_MINUTES_LEFT, currentPatient.predictedMinutes - minutesSpent);
}
