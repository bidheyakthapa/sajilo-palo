import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDuePayments } from '@/lib/repositories/payments';
import { findSettings } from '@/lib/repositories/settings';
import { findStation, findStations } from '@/lib/repositories/stations';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findVisitForPatient } from '@/lib/services/booking/timeForPatient';
import { findDoctorsHere } from '@/lib/services/checkIn/doctorAway';
import { describePayments } from '@/lib/services/counter/describePayments';
import { describePlace } from '@/lib/services/queue/describePlace';
import { describeStatus, isBreakOverdue } from '@/lib/services/queue/describeStatus';
import { describeLineState } from '@/lib/services/queue/departmentRanges';
import { listTurns } from '@/lib/services/queue/listTurns';
import { addDays } from '@/lib/time/dates';
import { dateInNepal } from '@/lib/time/clock';

const DAY = 24 * 60 * 60 * 1000;

/**
 * Where a patient is now, as the phone shows it. `stop` is from findOpenStop.
 * `turn` is what estimateTurn needs once the snapshot is closed. It is null for someone who does
 * not wait for a doctor.
 */
export async function describeStop(db, stop, time) {
  const place = await findPlaceOfStop(db, stop.id, dateInNepal(time));
  const settings = await findSettings(db);
  return {
    kind: place.kind,
    name: describePlace(place),
    location: place.location,
    stationName: place.stationName,
    roomName: place.roomName,
    hasStation: stop.stationId !== null,
    isCalled: stop.status === 'called',
    isBeingSeen: stop.status === 'serving',
    calledAt: stop.calledAt,
    minutesToCome: Number(settings.wait_for_called_minutes),
    payment: place.kind === 'payment' ? await describePayment(db, stop, settings, time) : null,
    ...(await describeTurn(db, stop, place.kind, time)),
  };
}

async function describePayment(db, stop, settings, time) {
  const { collectFor, amount } = describePayments(await findDuePayments(db, [stop.ticketId]));
  const freeDays = Number(settings.free_follow_up_days);
  return {
    collectFor,
    amount,
    // Only a ticket covers later visits, and only a ticket has an amount.
    freeUntil: amount === null ? null : new Date(time + freeDays * DAY),
  };
}

/**
 * How long a waiting patient still waits. `peopleBefore` counts the one who is being seen too.
 * Someone with no station yet has only a `turn`.
 */
async function describeTurn(db, stop, kind, time) {
  if (stop.status !== 'waiting') return { turn: null };

  const line = await readDepartmentLine(db, stop.departmentId, time);
  const { departmentId, id: stopId } = stop;
  const turn =
    kind === 'clinic' ? { departmentId, stopId, lineState: describeLineState(line) } : null;
  if (stop.stationId === null) return { turn };

  const { currentPatient } = line.stations.find(({ id }) => id === stop.stationId);
  const turns = listTurns(line, stop.stationId, time);
  const index = turns.findIndex(({ id }) => id === stop.id);
  const waiting = {
    turn,
    waitMinutes: turns[index].minutes,
    peopleBefore: index + (currentPatient ? 1 : 0),
  };
  if (kind !== 'clinic') return waiting;
  return { ...waiting, ...(await describeDoctor(db, stop, time)) };
}

/** While a break runs over, there is no `turn`, because any time would be a wild guess. */
async function describeDoctor(db, stop, time) {
  const stations = await findStations(db, stop.departmentId, dateInNepal(time));
  const station = stations.find(({ id }) => id === stop.stationId);
  const statusText = describeStatus(station, time);
  return isBreakOverdue(station, time) ? { statusText, turn: null } : { statusText };
}

/**
 * What someone can choose whose doctor has gone home. `choice` is from findChoice, and
 * `nextFreeTime` is the first free time from tomorrow on, or null. When their own doctor has none,
 * it is with someone else, and `nextDoctorName` says with whom.
 */
export async function describeChoice(db, choice, time) {
  const { stationId, departmentId, doctorName, departmentName, leftStopId, reportedAt } = choice;
  const idsHere = await findDoctorsHere(db, departmentId, time);
  const visit = await findOtherDay(db, choice, time);
  return {
    doctorName,
    departmentName,
    isReportReady: reportedAt !== null,
    wasInLine: leftStopId !== null,
    isWaiting: choice.waitingStopId !== null,
    hasOtherDoctor: idsHere.some((id) => id !== stationId),
    nextFreeTime: visit?.startsAt ?? null,
    nextDoctorName: visit?.isOtherDoctor ? (await findStation(db, visit.stationId)).name : null,
  };
}

/**
 * The first free time from tomorrow on, as { stationId, startsAt, isOtherDoctor }, or null. The own
 * doctor may have left the hospital, or have nothing free for 60 days. Then it is the first time of
 * a doctor who takes the bookings, or the patient could choose nothing.
 */
export async function findOtherDay(db, choice, time) {
  const { stationId, departmentId, patientId, patientName } = choice;
  const patient = { id: patientId, name: patientName };
  const search = { patient, departmentId, fromDate: addDays(dateInNepal(time), 1) };
  const visit = await findVisitForPatient(db, { ...search, stationId }, time);
  if (visit) return { ...visit, isOtherDoctor: false };
  if (stationId === null) return null;

  const otherVisit = await findVisitForPatient(db, { ...search, stationId: null }, time);
  return otherVisit && { ...otherVisit, isOtherDoctor: true };
}
