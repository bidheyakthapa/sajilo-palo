import { ApiError } from '@/lib/api/ApiError';
import { isWorking } from '@/lib/algorithms/leastWork';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findEarlierConsultationId, insertFollowUp } from '@/lib/repositories/appointments';
import { findChoice } from '@/lib/repositories/choices';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { hasPriority } from '@/lib/repositories/priorities';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { changeTicketStatus, findTicket } from '@/lib/repositories/tickets';
import { expectFreeTime } from '@/lib/services/booking/freeTimes';
import { cancelTicket } from '@/lib/services/checkIn/closeVisit';
import { describeArrival } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal, now } from '@/lib/time/clock';

/*
 * A follow-up, or a patient with a report, needs their own doctor. When that doctor has gone
 * home, the system never moves them. They choose on their phone, or reception does it for them.
 */

/** They see another doctor today, and keep the place they had. Returns where they go. */
export function seeOtherDoctor(user, ticketId) {
  return withTransaction(async (db) => {
    const { ticket, choice } = await lockChoice(db, user, ticketId);
    const time = now().getTime();
    const { stations } = await readDepartmentLine(db, choice.departmentId, time);
    if (!stations.some(isWorking)) {
      const message = 'No other doctor is here now. Please choose another day.';
      throw new ApiError(409, 'no_other_doctor', message);
    }
    const stopId = await rejoinLine(db, { ticket, choice, ownDoctorId: null }, time);
    const place = await findPlaceOfStop(db, stopId, dateInNepal(time));
    return { code: ticket.code, goTo: describePlace(place) };
  });
}

/** They come back to their own doctor on another day, at the time that the screen showed. */
export function comeAnotherDay(user, { id: ticketId, startsAt }) {
  return withTransaction(async (db) => {
    const { ticket, choice } = await lockChoice(db, user, ticketId);
    await expectFreeTime(db, { id: choice.stationId, departmentId: choice.departmentId }, startsAt);
    const fromConsultationId =
      choice.consultationId ?? (await findEarlierConsultationId(db, ticket.appointmentId));

    if (choice.consultationId === null) {
      await cancelTicket(db, ticket, 'cancelled');
    } else {
      // This keeps the next visit free, because a doctor still has to read the report.
      const change = { from: 'active', to: 'waiting_report' };
      expectChange(await changeTicketStatus(db, ticketId, change));
    }
    const visit = { patientId: ticket.patientId, stationId: choice.stationId, startsAt };
    await insertFollowUp(db, { ...visit, fromConsultationId });
  });
}

/**
 * Puts someone who had to choose back in a line. With `ownDoctorId`, it is the line of their own
 * doctor, who has come back. Lock the department first.
 */
export async function rejoinLine(db, { ticket, choice, ownDoctorId }, time) {
  const { ticketId, departmentId, consultationId, joinedAt, wasInLine } = choice;
  const isPriority = await hasPriority(db, ticket.patientId, dateInNepal(time));
  const back = { kind: 'lab_return', arrivedAt: wasInLine ? joinedAt.getTime() : time };
  const arrival =
    consultationId === null
      ? describeArrival(ticket, isPriority)
      : { ...back, appointmentAt: null, isPriority };
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId }, time);
}

/** Reception may choose for anyone, and a patient only for their own account. */
async function lockChoice(db, { role, accountId }, ticketId) {
  const ticket = await findTicket(db, ticketId);
  if (!ticket || (role === 'patient' && ticket.accountId !== accountId)) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  const seen = await findChoice(db, ticketId);
  await lockDepartments(db, [ticket.departmentId, seen?.departmentId ?? ticket.departmentId]);
  const choice = await findChoice(db, ticketId);
  expectChange(choice !== null && choice.departmentId === seen?.departmentId);
  return { ticket, choice };
}
