import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findStation } from '@/lib/repositories/stations';
import { hasPriority } from '@/lib/repositories/priorities';
import { findLastStop, findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { findActiveCode, findTicket, reopenMissedTicket } from '@/lib/repositories/tickets';
import { isOwnDoctorAway } from '@/lib/services/checkIn/doctorAway';
import { joinDoctorAfterCheckIn } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { settleReturnVisit } from '@/lib/services/checkIn/settleReturnVisit';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine, joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * Puts a patient who missed two calls back in the line where they missed them. They keep their
 * number, pay nothing again, and are sorted by this moment. If they need a doctor who has gone
 * home, `goTo` is null: they are in no line, and reception must ask what they want.
 */
export async function putBack(ticketId) {
  const time = now().getTime();
  const today = dateInNepal(time);
  return withTransaction(async (db) => {
    const ticket = await findTicket(db, ticketId);
    if (ticket?.visitDate !== today) {
      throw new ApiError(404, 'not_found', 'We could not find this number today.');
    }
    const missed = await findLastStop(db, ticketId);
    await lockDepartments(db, [missed.departmentId, ticket.departmentId]);

    await refuseIfNewNumber(db, ticket);
    expectChange(await reopenMissedTicket(db, ticketId, time));
    await settleReturnVisit(db, ticket.appointmentId);
    const isPriority = await hasPriority(db, ticket.patientId, today);
    const stopId = await joinSameLine(db, { ticketId, missed, isPriority }, time);
    const goTo = stopId && describePlace(await findPlaceOfStop(db, stopId, today));
    return { code: ticket.code, patientName: ticket.patientName, goTo };
  });
}

async function refuseIfNewNumber(db, ticket) {
  const newCode = await findActiveCode(db, ticket.patientId, ticket.departmentId);
  if (!newCode) return;
  const message = `This patient has a newer number, ${newCode}. Use that one.`;
  throw new ApiError(409, 'already_has_number', message);
}

async function joinSameLine(db, { ticketId, missed, isPriority }, time) {
  const { kind } = await findStation(db, missed.stationId);
  if (kind !== 'clinic') return joinDeskLine(db, { ticketId, kind, isPriority }, time);
  const { isLabReturn, isTransfer } = missed;
  if (!isLabReturn && !isTransfer) return joinDoctorAfterCheckIn(db, ticketId, time);

  // Whoever came back with a report needs the same doctor, just like a follow-up. A patient who
  // was sent to a second clinic has not seen a doctor there, so it is a new visit for anyone.
  const kindOfVisit = isLabReturn ? 'follow_up' : 'walk_in';
  const { departmentId, stationId: ownDoctorId } = missed;
  const visit = { kind: kindOfVisit, doctorId: ownDoctorId, departmentId };
  if (await isOwnDoctorAway(db, visit, time)) return null;
  const arrival = { kind: kindOfVisit, arrivedAt: time, appointmentAt: null, isPriority };
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId }, time);
}
