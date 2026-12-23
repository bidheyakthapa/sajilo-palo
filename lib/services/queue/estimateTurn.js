import { findDepartmentRanges } from '@/lib/services/queue/departmentRanges';

/**
 * When a waiting patient should see the doctor, as { from, to }, or null when nobody can call
 * them. `from` or `to` is null when that moment is now or already over. This is the one place
 * that every screen must ask. `turn` comes from describeStop.
 * Never call it inside a transaction.
 */
export async function estimateTurn({ departmentId, stopId, lineState }, time) {
  const range = (await findDepartmentRanges(departmentId, lineState, time)).get(stopId);
  if (range === undefined) return null;
  return { from: laterThan(time, range.from), to: laterThan(time, range.to) };
}

function laterThan(time, moment) {
  return moment > time ? new Date(moment) : null;
}
