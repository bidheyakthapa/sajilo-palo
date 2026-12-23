import { shouldStopWalkIns } from '@/lib/algorithms/closingTime';
import { chooseStation, isStillHere, minutesUntilTurn } from '@/lib/algorithms/leastWork';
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

/**
 * Says why a clinic cannot take a walk-in now, or null when it can. `reason` is only why, and
 * `message` also tells a patient what to do.
 */
export function findWalkInProblem(clinic, stations, time) {
  if (!stations.some((station) => isStillHere(station, time))) {
    const hadDoctor = stations.some(({ worksToday, isOnLeave }) => worksToday && !isOnLeave);
    const when = hadDoctor ? 'any more today' : 'today';
    return describeProblem(
      'no_doctor_today',
      `No ${clinic.name.toLowerCase()} doctor is here ${when}.`,
    );
  }
  if (shouldStopWalkIns(stations, DEFAULT_VISIT_MINUTES.new, time)) {
    return describeProblem('walk_ins_stopped', `${clinic.name} cannot take more walk-ins today.`);
  }
  return null;
}

function describeProblem(code, reason) {
  return { code, reason, message: `${reason} You can book a time.` };
}

function findWait(stations, time) {
  const walkIn = { sortTime: time, dueAt: null, predictedMinutes: DEFAULT_VISIT_MINUTES.new };
  return minutesUntilTurn(walkIn, chooseStation(walkIn, stations, time), time);
}
