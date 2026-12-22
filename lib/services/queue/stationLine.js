import { minutesUntilTurn } from '@/lib/algorithms/leastWork';

/**
 * One station with everyone it may call from its own line. `line` comes from readDepartmentLine.
 * People with no station are in everyone's line. Otherwise, those who come after them and get a
 * station at once would always go first.
 */
export function findOwnLine({ stations, withoutStation }, stationId) {
  const station = stations.find(({ id }) => id === stationId);
  return { ...station, waiting: inJoiningOrder([...station.waiting, ...withoutStation]) };
}

/** The queue rules let whoever joined first win when two sort times are equal. */
export function inJoiningOrder(patients) {
  return [...patients].sort((a, b) => a.id - b.id);
}

/**
 * Everyone who waits at a station as { id, minutes }, in the order they will be called.
 * It plays the line forward, so an appointment that is due later gets its real place.
 */
export function listTurns(station, time) {
  return station.waiting
    .map((patient) => {
      const others = station.waiting.filter((other) => other !== patient);
      return { id: patient.id, minutes: minutesUntilTurn(patient, { ...station, waiting: others }, time) };
    })
    .sort((a, b) => a.minutes - b.minutes);
}
