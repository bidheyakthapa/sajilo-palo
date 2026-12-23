import { MINUTE } from '@/lib/algorithms/rules';
import { estimateStartTimes } from '@/lib/algorithms/monteCarlo';
import { withSnapshot } from '@/lib/db/transaction';
import { readEstimateInput } from '@/lib/services/queue/readEstimateInput';

const KEEP_FOR = MINUTE;

/**
 * When everyone who waits in a department should start, as a Map of { from, to } by stop id.
 * Many phones ask every few seconds, so the server keeps one answer per department. It makes a
 * new one when the line has changed, or after a minute. Phones that ask at the same moment wait
 * for the same answer. `lineState` comes from describeLineState.
 * Never call it inside a transaction: it needs a connection of its own, and then a lot of time.
 */
export function findDepartmentRanges(departmentId, lineState, time) {
  // Next.js can load this file more than once, and all of them must share the answers.
  const answers = (globalThis.departmentRanges ??= new Map());
  const kept = answers.get(departmentId);
  const isRecent = kept !== undefined && Math.abs(time - kept.time) < KEEP_FOR;
  if (isRecent && kept.lineState === lineState) return kept.ranges;

  const answer = { lineState, time };
  answer.ranges = estimateDepartment(departmentId, answer, kept?.ranges);
  answers.set(departmentId, answer);
  // The next phone tries again after a mistake, such as a lost connection.
  answer.ranges.catch(() => answers.get(departmentId) === answer && answers.delete(departmentId));
  return answer.ranges;
}

/** Changes whenever someone joins, moves, is called or starts, or a doctor goes away. */
export function describeLineState({ stations, withoutStation }) {
  const describePeople = (people) => people.map(({ id, sortTime }) => [id, sortTime]);
  return JSON.stringify([
    describePeople(withoutStation),
    ...stations.map(({ id, isOpen, breaks, currentPatient, waiting }) => [
      id,
      isOpen,
      breaks.map(({ endsAt }) => endsAt),
      currentPatient?.startedAt,
      describePeople(waiting),
    ]),
  ]);
}

async function estimateDepartment(departmentId, answer, earlierRanges) {
  const { time } = answer;
  const { department, past } = await withSnapshot((db) =>
    readEstimateInput(db, departmentId, time),
  );
  // The line may have changed since the phone looked, and the answer is for the line read here.
  const { stations, waitingWithoutStation: withoutStation } = department;
  answer.lineState = describeLineState({ stations, withoutStation });

  // The snapshot is closed now. The plays take long, and must not hold a connection.
  const shownRanges = await earlierRanges?.catch(() => undefined);
  const ranges = estimateStartTimes(department, past, time, Math.random, shownRanges);
  return new Map(ranges.map(({ id, from, to }) => [id, { from, to }]));
}
