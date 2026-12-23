import { ApiError } from '@/lib/api/ApiError';
import { chooseStation, isWorking } from '@/lib/algorithms/leastWork';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findEarlierConsultationId } from '@/lib/repositories/appointments';
import { findChoice } from '@/lib/repositories/choices';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { returnToLine } from '@/lib/repositories/doctorLeaves';
import { extendCover, hasPaidFee } from '@/lib/repositories/payments';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { moveStop } from '@/lib/repositories/stops';
import { findTicket, wasPutBack } from '@/lib/repositories/tickets';
import { bookFollowUp } from '@/lib/services/booking/bookFollowUp';
import { cancelTicket } from '@/lib/services/checkIn/closeVisit';
import { findNextDepartments, sendOn } from '@/lib/services/lab/sendOn';
import { findArrival } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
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
    if (choice.leftStopId !== null) await moveToOtherDoctor(db, choice, time);
    const place = await findPlaceOfStop(db, stopId, dateInNepal(time));
    return { code: ticket.code, goTo: describePlace(place) };
  });
}

async function moveToOtherDoctor(db, { leftStopId, stationId, departmentId }, time) {
  const { stations } = await readDepartmentLine(db, departmentId, time);
  const { waiting } = stations.find(({ id }) => id === stationId);
  const patient = waiting.find(({ id }) => id === leftStopId);
  const station = chooseStation(patient, stations, time, { canRunLate: true });
  expectChange(await moveStop(db, leftStopId, station.id));
}

/**
 * They come back to their own doctor on another day, at the time that the screen showed. It
 * stays as free as it was today, because it is not their fault that the doctor left. `next` is
 * what the staff should tell someone who came with a report, or null.
 */
export function comeAnotherDay(user, { id: ticketId, startsAt }) {
  return withTransaction(async (db) => {
    const desks = await findNextDepartments(db, ticketId);
    const { ticket, choice } = await lockChoice(db, user, ticketId, desks);
    const { patientId } = ticket;
    const { stationId, departmentId, consultationId } = choice;
    const time = now().getTime();
    const fromConsultationId =
      consultationId ?? (await findEarlierConsultationId(db, ticket.appointmentId));

    if (consultationId === null) await cancelTicket(db, ticket, 'cancelled');
    await bookFollowUp(db, { patientId, stationId, startsAt, fromConsultationId }, time);
    if (consultationId === null) {
      await keepFree(db, { patientId, departmentId, startsAt }, time);
      return { next: null };
    }
    // The visit for a report is free anyway. They may still need the medicine that waited for
    // the doctor, so they get it before they go home.
    return { next: await sendOn(db, ticketId, time) };
  });
}

/** Only a fee that covers today is extended, so that one that has run out does not come back. */
async function keepFree(db, { patientId, departmentId, startsAt }, time) {
  const fee = { patientId, departmentId, today: dateInNepal(time), isFollowUp: true };
  if (!(await hasPaidFee(db, fee))) return;
  await extendCover(db, { patientId, departmentId, until: dateInNepal(new Date(startsAt)) });
}

/**
 * Puts someone who had to choose back in a line, and returns the id of their stop. Who was in
 * the line before gets that very place back, with a missed call if they had one. With
 * `ownDoctorId`, it is the line of their own doctor. Lock the department first.
 */
export async function rejoinLine(db, { ticket, choice, ownDoctorId }, time) {
  const { ticketId, departmentId, leftStopId, reportedAt } = choice;
  if (leftStopId !== null) {
    expectChange(await returnToLine(db, leftStopId));
    return leftStopId;
  }
  const arrival = await findArrival(db, ticket, time);
  // A missed turn costs the head start, so that patient keeps the arrival from above.
  const isBackWithReport = choice.consultationId !== null && !(await wasPutBack(db, ticketId));
  const place = isBackWithReport
    ? { ...arrival, kind: 'lab_return', arrivedAt: reportedAt.getTime(), appointmentAt: null }
    : arrival;
  return joinDoctorLine(db, { ticketId, departmentId, arrival: place, ownDoctorId }, time);
}

/** Reception may choose for anyone, and a patient only for their own account. */
async function lockChoice(db, { role, accountId }, ticketId, moreDepartments = []) {
  const ticket = await findTicket(db, ticketId);
  if (!ticket || (role === 'patient' && ticket.accountId !== accountId)) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  const seen = await findChoice(db, ticketId);
  const lines = [ticket.departmentId, seen?.departmentId ?? ticket.departmentId];
  await lockDepartments(db, [...lines, ...moreDepartments]);
  const choice = await findChoice(db, ticketId);
  expectChange(choice !== null && choice.departmentId === seen?.departmentId);
  return { ticket, choice };
}
