import { chooseStation } from '../../lib/algorithms/leastWork.js';

/**
 * A way to run the lines. `choose` gives a walk-in their doctor, or nobody.
 * @typedef {object} Method
 * @property {string} name
 * @property {(patient: object, stations: object[], now: number, walkInsBefore: number) => object|null} choose
 * @property {boolean} freeDoctorTakesWalkIns
 * @property {boolean} alwaysHelps Doctors call the earliest walk-in from any line, even when
 *   their own line is not empty
 * @property {boolean} hasSharedLine
 * @property {boolean} dueFirst
 */

const usual = {
  freeDoctorTakesWalkIns: false,
  alwaysHelps: false,
  hasSharedLine: false,
  dueFirst: true,
};

function takeTurns(patient, stations, now, walkInsBefore) {
  return stations[walkInsBefore % stations.length];
}

function chooseFewestPeople(patient, stations) {
  const countPeople = ({ waiting, currentPatient }) => waiting.length + (currentPatient ? 1 : 0);
  return stations.reduce((best, station) =>
    countPeople(station) < countPeople(best) ? station : best,
  );
}

function chooseLeastWork(patient, stations, now) {
  return chooseStation(patient, stations, now);
}

export const ourMethod = {
  ...usual,
  name: 'Least-Work-Left, and a free doctor takes walk-ins',
  choose: chooseLeastWork,
  freeDoctorTakesWalkIns: true,
};

const fewestPeople = { ...usual, name: 'Fewest people', choose: chooseFewestPeople };
const leastWork = { ...usual, name: 'Least-Work-Left', choose: chooseLeastWork };
const sharedLine = { ...usual, name: 'One shared line', choose: () => null, hasSharedLine: true };

/** Five ways to choose a line. */
export const lineMethods = [
  { ...usual, name: 'Take turns', choose: takeTurns },
  fewestPeople,
  leastWork,
  ourMethod,
  sharedLine,
];

/** Two ways to give a doctor, compared directly. */
export const choosingMethods = [fewestPeople, leastWork];

/** Our method, one shared line, and a step between them that shows where the difference comes from. */
export const sharingMethods = [
  ourMethod,
  { ...ourMethod, name: 'The same, but doctors help before their own line is empty', alwaysHelps: true },
  sharedLine,
];

/** Two ways to sort a line. */
export const sortMethods = [
  { ...ourMethod, name: 'Sort time only', dueFirst: false },
  { ...ourMethod, name: 'Due appointments first' },
];
