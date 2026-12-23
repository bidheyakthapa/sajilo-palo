import { ApiError } from '@/lib/api/ApiError';
import { deleteConsultation } from '@/lib/repositories/consultations';
import { deleteDuePayments } from '@/lib/repositories/payments';
import { findVisitWithLateReport } from '@/lib/repositories/returnVisits';
import { findStation } from '@/lib/repositories/stations';
import { findCurrentStop, findPlaceOfStop, findStopById } from '@/lib/repositories/stopDetails';
import {
  deleteBookedReturn,
  deleteWaitingStop,
  findReplacedVisit,
  findLastSavedStopId,
  findNextStopId,
  reopenStop,
  restoreVisit,
  uncallStop,
} from '@/lib/repositories/stopUndo';
import { changeTicketStatus, findActiveCode, findTicket } from '@/lib/repositories/tickets';
import { atStation } from '@/lib/services/queue/atStation';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { dateInNepal } from '@/lib/time/clock';
import { UNDO_SECONDS, isUndoOver } from '@/lib/undoTime';

/**
 * Takes back a saved visit, as if it was never saved. The patient is with the doctor again, and
 * the one who was called next is back where they waited. If it is too late, the message says why.
 */
export function undoVisit(user, stopId) {
  const work = async (db, station, time) => {
    const saved = await findStopById(db, stopId);
    expectChange(saved?.stationId === station.id && saved.status === 'done');
    if (isUndoOver(saved.finishedAt, time)) {
      throw tooLate(`The ${UNDO_SECONDS} seconds are over.`);
    }

    const called = await findCurrentStop(db, station.id);
    await refuseIfNextVisitBegan(db, station, saved, called);
    if (called) await sendBack(db, station, called);
    await takePatientBack(db, saved, time);
  };
  return atStation(user, work, (db) => findOtherDepartments(db, stopId));
}

async function refuseIfNextVisitBegan(db, station, saved, called) {
  if (called?.status === 'serving') throw tooLate(`${called.code} has already started.`);
  if ((await findLastSavedStopId(db, station.id)) !== saved.id) {
    throw tooLate('You have saved another visit since then.');
  }
}

/** A patient taken from another doctor goes back to them, unless that doctor has gone home. */
async function sendBack(db, station, called) {
  const previous = await findStation(db, called.previousStationId);
  const hasGoneHome = previous?.status === 'closed';
  const stationId = hasGoneHome ? station.id : called.previousStationId;
  expectChange(await uncallStop(db, called.id, stationId));
}

async function takePatientBack(db, saved, time) {
  const nextStopId = await findNextStopId(db, saved);
  if (nextStopId === null) {
    await reopenTicket(db, saved);
  } else {
    await refuseIfMovedOn(db, await findStopById(db, nextStopId), time);
    expectChange(await deleteWaitingStop(db, nextStopId));
    await deleteDuePayments(db, saved.ticketId);
  }
  await deleteBookedReturn(db, saved);
  const lateReportId = await findVisitWithLateReport(db, saved);
  const replaced = await findReplacedVisit(db, saved, lateReportId);
  if (replaced && !(await restoreVisit(db, replaced))) {
    throw tooLate('Someone else has just booked the time of the first return visit.');
  }
  await deleteConsultation(db, saved.id);
  expectChange(await reopenStop(db, saved.id));
}

async function refuseIfMovedOn(db, next, time) {
  if (next.status === 'waiting') return;
  if (next.status === 'cancelled') throw tooLate(`${next.code} has left the line.`);
  const place = describePlace(await findPlaceOfStop(db, next.id, dateInNepal(time)));
  throw tooLate(`${next.code} has already been called to ${place}.`);
}

/** The patient was sent home, which closed the ticket. They may have a new number already. */
async function reopenTicket(db, { ticketId }) {
  const { patientId, departmentId, code } = await findTicket(db, ticketId);
  const newCode = await findActiveCode(db, patientId, departmentId);
  if (newCode) throw tooLate(`${code} has a new number, ${newCode}.`);
  expectChange(await changeTicketStatus(db, ticketId, { from: 'done', to: 'active' }));
}

/** Everywhere the patient may be now, and the clinic of the ticket, which may be another one. */
async function findOtherDepartments(db, stopId) {
  const saved = await findStopById(db, stopId);
  if (!saved) return [];
  const { departmentId } = await findTicket(db, saved.ticketId);
  const nextStopId = await findNextStopId(db, saved);
  const next = nextStopId === null ? null : await findStopById(db, nextStopId);
  return next ? [departmentId, next.departmentId] : [departmentId];
}

function tooLate(reason) {
  return new ApiError(409, 'too_late', `It is too late to undo. ${reason}`);
}
