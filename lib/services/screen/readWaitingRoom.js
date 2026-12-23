import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { withSnapshot } from '@/lib/db/transaction';
import { isStillHere } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';
import { findStations } from '@/lib/repositories/stations';
import { findCodesOfOpenStops } from '@/lib/repositories/stopCodes';
import { openHospital } from '@/lib/services/openHospital';
import { describeStatus } from '@/lib/services/queue/describeStatus';
import { listTurns } from '@/lib/services/queue/listTurns';
import { dateInNepal, now } from '@/lib/time/clock';

const NEXT_TO_SHOW = 2;
const KINDS = ['clinic', 'payment', 'lab', 'pharmacy'];

/** Every department that can have a screen on the wall. */
export async function listWaitingRooms() {
  const departments = [];
  for (const kind of KINDS) departments.push(...(await findDepartmentsByKind(getPool(), kind)));
  return departments.map(({ id, name }) => ({ id, name }));
}

/**
 * The screen on the wall of one department. Anyone in the room can read it, so it has only
 * numbers and rooms, and never a name.
 */
export async function readWaitingRoom(departmentId) {
  // Nobody signs in here, so this screen must start the morning clean-up itself.
  await openHospital();
  return withSnapshot((db) => describeWaitingRoom(db, departmentId, now().getTime()));
}

async function describeWaitingRoom(db, departmentId, time) {
  const department = await findDepartment(db, departmentId);
  if (!department) throw new ApiError(404, 'not_found', 'We could not find this department.');

  const line = await readDepartmentLine(db, departmentId, time);
  // People with no station are listed apart, and not once in every room.
  const ownLines = { ...line, withoutStation: [] };
  const stations = await findStations(db, departmentId, dateInNepal(time));
  const openStops = await findCodesOfOpenStops(db, departmentId);
  const codeOf = (stopId) => openStops.find(({ id }) => id === stopId).code;
  const shown = line.stations.filter(
    (station) => isStillHere(station, time) || station.currentPatient,
  );

  return {
    departmentName: department.name,
    kind: department.kind,
    now: new Date(time),
    rooms: shown.map((station) => {
      const { roomName, name, ...details } = stations.find(({ id }) => id === station.id);
      const current = openStops.find((stop) => stop.stationId === station.id && stop.isCurrent);
      return {
        id: station.id,
        name: roomName ?? name,
        code: current?.code ?? null,
        isCalled: current?.isCalled ?? false,
        next: listTurns(ownLines, station.id, time)
          .slice(0, NEXT_TO_SHOW)
          .map(({ id }) => codeOf(id)),
        statusText: describeStatus(details, time),
      };
    }),
    withoutRoom: line.withoutStation.map(({ id }) => codeOf(id)),
  };
}
