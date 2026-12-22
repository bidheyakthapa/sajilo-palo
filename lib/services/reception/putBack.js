import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findStation } from '@/lib/repositories/stations';
import { hasPriority } from '@/lib/repositories/priorities';
import { findLastStop, findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { changeTicketStatus, findActiveCode, findTicket } from '@/lib/repositories/tickets';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine, joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * Puts a patient who missed two calls back in the line where they missed them. They keep their
 * number, pay nothing again, and are sorted by this moment.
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
    expectChange(await changeTicketStatus(db, ticketId, { from: 'missed', to: 'active' }));
    const isPriority = await hasPriority(db, ticket.patientId, today);
    const stopId = await joinSameLine(db, { ticket, missed, isPriority }, time);
    const place = await findPlaceOfStop(db, stopId, today);
    return { code: ticket.code, patientName: ticket.patientName, goTo: describePlace(place) };
  });
}

async function refuseIfNewNumber(db, ticket) {
  const newCode = await findActiveCode(db, ticket.patientId, ticket.departmentId);
  if (!newCode) return;
  const message = `This patient has a newer number, ${newCode}. Use that one.`;
  throw new ApiError(409, 'already_has_number', message);
}

async function joinSameLine(db, { ticket, missed, isPriority }, time) {
  const { kind } = await findStation(db, missed.stationId);
  if (kind !== 'clinic') return joinDeskLine(db, { ticketId: ticket.id, kind, isPriority }, time);

  // A walk-in who came back with a report needs the same doctor, just like a follow-up.
  const needsSameDoctor = ticket.kind === 'walk_in' && !missed.canMove;
  const arrival = {
    kind: needsSameDoctor ? 'follow_up' : ticket.kind,
    arrivedAt: time,
    appointmentAt: null,
    isPriority,
  };
  const { departmentId, stationId: ownDoctorId } = missed;
  return joinDoctorLine(db, { ticketId: ticket.id, departmentId, arrival, ownDoctorId }, time);
}
