import { DESK_ROLES } from '@/lib/auth/places';
import { getPool } from '@/lib/db/pool';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findStations } from '@/lib/repositories/stations';
import { findTodaysNumbers } from '@/lib/repositories/today';
import { describeDoctor } from '@/lib/services/admin/today/describeDoctor';
import { findProblem } from '@/lib/services/admin/today/findProblem';
import { dateInNepal, now } from '@/lib/time/clock';

/** Everything on the Today page: numbers, problems and doctors. It holds no patient's name. */
export async function readToday() {
  const time = now().getTime();
  const today = dateInNepal(time);
  const problems = [];
  const doctors = [];

  for (const kind of ['clinic', ...DESK_ROLES]) {
    for (const department of await findDepartmentsByKind(getPool(), kind)) {
      const stations = await findStations(getPool(), department.id, today);
      const line = await readDepartmentLine(getPool(), department.id, time);
      const names = stations.map(({ name }) => name);
      problems.push(findProblem(department, line, names, time));
      if (kind === 'clinic') doctors.push(...describeDoctors(department, stations, line, time));
    }
  }

  const { averageWait, longestWait, ...counts } = await findTodaysNumbers(getPool(), {
    today,
    now: time,
  });
  return {
    now: time,
    ...counts,
    averageWait: toWholeMinutes(averageWait),
    longestWait: toWholeMinutes(longestWait),
    problems: problems.filter(Boolean),
    doctors,
  };
}

function toWholeMinutes(minutes) {
  return minutes === null ? null : Math.round(minutes);
}

/** Only the doctors who are planned for today. */
function describeDoctors({ name }, stations, line, time) {
  return stations
    .filter(({ worksToday }) => worksToday)
    .map((station) => {
      const inLine = line.stations.find(({ id }) => id === station.id);
      return describeDoctor(name, station, inLine, time);
    });
}
