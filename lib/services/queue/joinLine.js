import { chooseStation, isStillHere } from '@/lib/algorithms/leastWork';
import { DEFAULT_VISIT_MINUTES } from '@/lib/algorithms/rules';
import {
  calculateDeskSortTime,
  calculateDueAt,
  calculateSortTime,
  canMoveToAnotherDoctor,
  hasHeadStart,
  startAgain,
} from '@/lib/algorithms/sortTime';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findPutBackTime } from '@/lib/repositories/putBack';
import { insertStop } from '@/lib/repositories/stops';
import { predictMinutes } from '@/lib/services/queue/predictMinutes';
import { readQueueRules } from '@/lib/services/queue/queueRules';

/**
 * Puts a ticket in a doctor's line and returns the new stop's id. Lock the department first.
 * `arrival` is described in lib/algorithms/types.js. `ownDoctorId` is the station of the doctor
 * they are booked with or came back to, or null. When that doctor has gone home, someone else is
 * chosen. When every doctor has, it returns null and the patient is in no line.
 * Every way to a doctor comes through here, so this is where "Put back" counts.
 */
export async function joinDoctorLine(db, visit, time) {
  const { ticketId, departmentId, ownDoctorId } = visit;
  const putBackAt = await findPutBackTime(db, ticketId);
  const arrival = putBackAt === null ? visit.arrival : startAgain(visit.arrival, putBackAt);
  const rules = await readQueueRules(db);
  const needsLessTime = arrival.kind === 'follow_up' || arrival.kind === 'lab_return';
  const visitType = needsLessTime ? 'followUp' : 'new';
  const place = {
    sortTime: calculateSortTime(arrival, rules),
    dueAt: calculateDueAt(arrival, rules),
    hasHeadStart: hasHeadStart(arrival),
    canMove: canMoveToAnotherDoctor(arrival, rules),
  };

  const { stations } = await readDepartmentLine(db, departmentId, time);
  const here = stations.filter((station) => isStillHere(station, time));
  if (here.length === 0) return null;
  const ownDoctor = here.find((station) => station.id === ownDoctorId);
  const staysWithDoctor = ownDoctor && !place.canMove;
  const station = staysWithDoctor ? ownDoctor : chooseOpenStation(place, visitType, here, time);
  return saveStop(db, { ticketId, departmentId, station, visitType, place }, time);
}

/**
 * Puts a ticket in the line of a payment window, lab desk or pharmacy counter, and returns the
 * new stop's id. `kind` is 'payment', 'lab' or 'pharmacy'. Lock that department first.
 */
export async function joinDeskLine(db, { ticketId, kind, isPriority }, time) {
  const [{ id: departmentId }] = await findDepartmentsByKind(db, kind);
  const place = {
    sortTime: calculateDeskSortTime(time, isPriority, await readQueueRules(db)),
    dueAt: null,
    hasHeadStart: isPriority,
    canMove: true,
  };

  const { stations } = await readDepartmentLine(db, departmentId, time);
  const station = chooseOpenStation(place, kind, stations, time);
  return saveStop(db, { ticketId, departmentId, station, visitType: kind, place }, time);
}

// Whoever gets this far is in the hospital already, so a doctor may run late for them.
// Check-in is where walk-ins are stopped near the end of the day.
function chooseOpenStation(place, visitType, stations, time) {
  const patient = { ...place, predictedMinutes: DEFAULT_VISIT_MINUTES[visitType] };
  return chooseStation(patient, stations, time, { canRunLate: true });
}

async function saveStop(db, { ticketId, departmentId, station, visitType, place }, time) {
  const stationId = station?.id ?? null;
  return insertStop(db, {
    ...place,
    ticketId,
    departmentId,
    stationId,
    // With no station there is nobody to stay with, so the next free one takes them.
    canMove: place.canMove || stationId === null,
    joinedAt: time,
    predictedMinutes: await predictMinutes(db, visitType, stationId),
  });
}
