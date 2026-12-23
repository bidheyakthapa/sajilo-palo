import { chooseStation, isStillHere, minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { DEFAULT_VISIT_MINUTES } from '@/lib/algorithms/rules';
import { countOf } from '@/lib/services/admin/askFirst';

/** From this many minutes on, the admin should look at the desks of a place. */
const SLOW_FROM_MINUTES = 15;

const WORDS = {
  payment: {
    slow: 'The payment windows are slow.',
    desk: 'payment window',
    place: 'a payment window',
  },
  lab: { slow: 'The lab is slow.', desk: 'lab desk', place: 'the lab' },
  pharmacy: { slow: 'The pharmacy is slow.', desk: 'pharmacy counter', place: 'the pharmacy' },
};

/**
 * Says what needs attention in one department now, as { title, detail, desk }, or null when all is
 * well. `desk` is a closed desk that could open, with the words for its button.
 * @param {{ kind: string, name: string }} department
 * @param {object} line What readDepartmentLine returns
 * @param {string[]} stationNames The names, in the same order as the stations
 */
export function findProblem({ kind, name }, { stations, withoutStation }, stationNames, time) {
  const inLines = stations.flatMap(({ waiting }) => waiting).length;
  const count = inLines + withoutStation.length;
  if (count === 0) return null;
  const isAnyoneHere = stations.some((station) => isStillHere(station, time));
  const people = `${countOf(count, 'patient')} ${count === 1 ? 'is' : 'are'} waiting`;

  if (kind === 'clinic') {
    if (withoutStation.length === 0 || isAnyoneHere) return null;
    return { title: `No ${name} doctor is at work.`, detail: `${people}.`, desk: null };
  }

  const desk = findClosedDesk(kind, stations, stationNames);
  if (!isAnyoneHere) {
    return { title: `Nobody is at ${WORDS[kind].place}.`, detail: `${people}.`, desk };
  }
  const minutes = Math.round(findWait(kind, stations, time));
  if (minutes < SLOW_FROM_MINUTES) return null;
  return { title: WORDS[kind].slow, detail: `${people} about ${minutes} minutes.`, desk };
}

/** The wait of someone who joins the best line now. */
function findWait(kind, stations, time) {
  const next = { sortTime: time, dueAt: null, predictedMinutes: DEFAULT_VISIT_MINUTES[kind] };
  return minutesUntilTurn(next, chooseStation(next, stations, time), time);
}

function findClosedDesk(kind, stations, stationNames) {
  const index = stations.findIndex(({ isOpen }) => !isOpen);
  if (index === -1) return null;
  const openCount = stations.filter(({ isOpen }) => isOpen).length;
  const which = ['a', 'a second'][openCount] ?? 'another';
  return {
    id: stations[index].id,
    name: stationNames[index],
    label: `Open ${which} ${WORDS[kind].desk}`,
  };
}
