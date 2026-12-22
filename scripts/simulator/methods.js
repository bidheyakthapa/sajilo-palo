import { chooseStation } from '../../lib/algorithms/leastWork.js';

/**
 * A way to run the lines. `choose` gives a walk-in their doctor, or nobody.
 * @typedef {object} Method
 * @property {string} name
 * @property {(patient: object, stations: object[], now: number, walkInsBefore: number) => object|null} choose
 * @property {boolean} freeDoctorTakesWalkIns
 * @property {boolean} hasSharedLine
 * @property {boolean} dueFirst
 */

const usual = { freeDoctorTakesWalkIns: false, hasSharedLine: false, dueFirst: true };

function takeTurns(patient, stations, now, walkInsBefore) {
  return stations[walkInsBefore % stations.length];
}

function chooseFewestPeople(patient, stations) {
  const countPeople = ({ waiting, currentPatient }) => waiting.length + (currentPatient ? 1 : 0);
  return stations.reduce((best, station) =>
    countPeople(station) < countPeople(best) ? station : best,
  );
}

export const ourMethod = {
  ...usual,
  name: 'Least-Work-Left, and a free doctor takes walk-ins',
  choose: chooseStation,
  freeDoctorTakesWalkIns: true,
};

/** Five ways to choose a line. */
export const lineMethods = [
  { ...usual, name: 'Take turns', choose: takeTurns },
  { ...usual, name: 'Fewest people', choose: chooseFewestPeople },
  { ...usual, name: 'Least-Work-Left', choose: chooseStation },
  ourMethod,
  { ...usual, name: 'One shared line', choose: () => null, hasSharedLine: true },
];

/** Two ways to sort a line. */
export const sortMethods = [
  { ...ourMethod, name: 'Sort time only', dueFirst: false },
  { ...ourMethod, name: 'Due appointments first' },
];
