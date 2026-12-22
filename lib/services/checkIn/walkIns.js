import { shouldStopWalkIns } from '@/lib/algorithms/closingTime';
import { chooseStation, isWorking, minutesUntilTurn } from '@/lib/algorithms/leastWork';
import { DEFAULT_VISIT_MINUTES } from '@/lib/algorithms/rules';
import { getPool } from '@/lib/db/pool';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { now } from '@/lib/time/clock';

/**
 * Every clinic with the wait for a new walk-in in minutes. If it cannot take one,
 * `waitMinutes` is null and `problem` says why.
 */
export async function listClinics() {
  const time = now().getTime();
  const clinics = await findDepartmentsByKind(getPool(), 'clinic');
  return Promise.all(
    clinics.map(async (clinic) => {
      const { stations } = await readDepartmentLine(getPool(), clinic.id, time);
      const problem = findWalkInProblem(clinic, stations, time)?.message ?? null;
      const waitMinutes = problem ? null : findWait(stations, time);
      return { id: clinic.id, name: clinic.name, waitMinutes, problem };
    }),
  );
}

/** Says why a clinic cannot take a walk-in now, as { code, message }, or null when it can. */
export function findWalkInProblem(clinic, stations, time) {
  if (!stations.some(isWorking)) {
    const message = `No ${clinic.name.toLowerCase()} doctor is here today.`;
    return { code: 'no_doctor_today', message };
  }
  if (shouldStopWalkIns(stations, DEFAULT_VISIT_MINUTES.new, time)) {
    const message = `${clinic.name} cannot take more walk-ins today. You can book a time.`;
    return { code: 'walk_ins_stopped', message };
  }
  return null;
}

function findWait(stations, time) {
  const walkIn = { sortTime: time, dueAt: null, predictedMinutes: DEFAULT_VISIT_MINUTES.new };
  return minutesUntilTurn(walkIn, chooseStation(walkIn, stations, time), time);
}
