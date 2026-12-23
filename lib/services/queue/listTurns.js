import { minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { findOwnLine } from '@/lib/services/queue/ownLine';

/**
 * Everyone who waits at a station as { id, minutes }, in the order they will be called.
 * `line` comes from readDepartmentLine. It plays the line forward, so an appointment that is due
 * later gets its real place.
 */
export function listTurns(line, stationId, time) {
  const station = line.stations.find(({ id }) => id === stationId);
  const waiting = findOwnLine(line, stationId);
  return waiting
    .map((patient) => {
      const others = waiting.filter((other) => other !== patient);
      const minutes = minutesUntilTurn(patient, { ...station, waiting: others }, time);
      return { id: patient.id, minutes };
    })
    .toSorted((a, b) => a.minutes - b.minutes);
}
