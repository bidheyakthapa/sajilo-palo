import { MINUTE } from '../../lib/algorithms/rules.js';
import { makeDay } from './makeDay.js';
import { playDay } from './playDay.js';
import { average, marginOfError, valueAt } from './statistics.js';

/** What is measured on each day, mostly in minutes. Empty when nobody of that kind came. */
const measures = {
  averageWait: (stops) => average(stops.map(findWait)),
  longestWait: (stops) => Math.max(...stops.map(findWait)),
  priorityWait: (stops) => averageWaitOf(stops, ({ patient }) => patient.isPriority),
  appointmentWait: (stops) => averageWaitOf(stops, ({ appointmentAt }) => appointmentAt !== null),
  walkInWait: (stops) =>
    averageWaitOf(stops, ({ appointmentAt, isLabReturn }) => appointmentAt === null && !isLabReturn),
  changedDoctorPercent: (stops) => {
    const walkIns = stops.filter(({ canMove }) => canMove);
    if (walkIns.length === 0) return null;
    return average(walkIns.map((stop) => (hasChangedDoctor(stop) ? 100 : 0)));
  },
};

// From check-in, the return from the lab, or the appointment time if they came before it.
// Someone seen before their appointment did not wait.
function findWait({ startedAt, canWaitFrom }) {
  return Math.max(0, startedAt - canWaitFrom) / MINUTE;
}

function hasChangedDoctor({ firstStationId, stationId }) {
  return firstStationId !== null && firstStationId !== stationId;
}

function averageWaitOf(stops, isIncluded) {
  const chosen = stops.filter(isIncluded);
  return chosen.length === 0 ? null : average(chosen.map(findWait));
}

/**
 * Plays the same made-up days with every method.
 * @param {object} dayType
 * @param {import('./methods.js').Method[]} methods The first one is what the others are compared with
 * @param {number} days
 * @param {number} seed
 * @returns {{ name: string, results: Record<string, object> }[]}
 */
export function compareMethods(dayType, methods, days, seed) {
  const daily = methods.map(() => []);
  for (let number = 0; number < days; number += 1) {
    const day = makeDay(dayType, seed, number);
    methods.forEach((method, index) => {
      const seen = playDay(day, method).filter(({ startedAt }) => startedAt !== null);
      daily[index].push(measureDay(seen));
    });
  }
  return methods.map(({ name }, index) => ({
    name,
    results: summarise(daily[index], daily[0]),
  }));
}

function measureDay(stops) {
  return Object.fromEntries(Object.entries(measures).map(([name, measure]) => [name, measure(stops)]));
}

function summarise(days, baselineDays) {
  return Object.fromEntries(
    Object.keys(measures).map((name) => {
      const values = days.map((day) => day[name]).filter((value) => value !== null);
      const differences = days
        .map((day, index) => (day[name] === null ? null : day[name] - baselineDays[index][name]))
        .filter((value) => value !== null);
      return [name, {
        average: average(values),
        lowDay: valueAt(values, 0.1),
        highDay: valueAt(values, 0.9),
        difference: average(differences),
        margin: marginOfError(differences),
      }];
    }),
  );
}
