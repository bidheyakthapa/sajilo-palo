import { ApiError } from '@/lib/api/ApiError';
import { chooseStation, isStillHere } from '@/lib/algorithms/leastWork';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import {
  changeAppointmentStatus,
  findEarlierConsultationId,
  findReturnVisit,
} from '@/lib/repositories/appointments';
import { forgetFollowUpDates } from '@/lib/repositories/consultations';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { returnToLine } from '@/lib/repositories/doctorLeaves';
import { lockPatient } from '@/lib/repositories/patients';
import { cancelStop } from '@/lib/repositories/stopChanges';
import { findOpenStop, findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { moveStop } from '@/lib/repositories/stops';
import { findTicket, hasSeenDoctor, openToAnyDoctor, wasPutBack } from '@/lib/repositories/tickets';
import { bookFollowUp } from '@/lib/services/booking/bookFollowUp';
import { keepFee, readVisitCost } from '@/lib/services/booking/visitCost';
import { isFreeOn } from '@/lib/services/booking/visitFee';
import { cancelTicket } from '@/lib/services/checkIn/closeVisit';
import { findDoctorsHere } from '@/lib/services/checkIn/doctorAway';
import { findNextDepartments, sendOn } from '@/lib/services/lab/sendOn';
import { findArrival } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDoctorLine } from '@/lib/services/queue/joinLine';
import { findOtherDay } from '@/lib/services/tickets/describeWaiting';
import { findChoice } from '@/lib/services/tickets/findChoices';
import { dateInNepal, now } from '@/lib/time/clock';

/*
 * A follow-up, or a patient with a report, needs their own doctor. When that doctor has gone
 * home, the system never moves them. When every doctor has, the others cannot be seen today
 * either. They choose on their phone, or reception does it for them.
 */

/** They see another doctor today, and keep the place they had. Returns where they go. */
export function seeOtherDoctor(user, ticketId) {
  return withTransaction(async (db) => {
    const { choice } = await lockChoice(db, user, ticketId);
    const time = now().getTime();
    const idsHere = await findDoctorsHere(db, choice.departmentId, time);
    if (!idsHere.some((id) => id !== choice.stationId)) {
      const message = 'No other doctor is here now. Please choose another day.';
      throw new ApiError(409, 'no_other_doctor', message);
    }
    // Otherwise they are asked again after a missed turn, although they have chosen.
    await openToAnyDoctor(db, ticketId);
    const ticket = await findTicket(db, ticketId);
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
  const others = stations.filter((each) => each.id !== stationId && isStillHere(each, time));
  const station = chooseStation(patient, others, time, { canRunLate: true });
  expectChange(await moveStop(db, leftStopId, station.id));
}

/**
 * They come on another day, at the time that the screen showed: to their own doctor if they need
 * that one and it has a free time. It stays as free as it was today, because it is not their
 * fault that the doctor left.
 * `next` is what the staff should tell someone who has seen a doctor today, or null. `goTo` is
 * where they must go before they go home, or null.
 */
export function comeAnotherDay(user, { id: ticketId, startsAt }) {
  return withTransaction(async (db) => {
    const desks = await findNextDepartments(db, ticketId);
    const { ticket, choice } = await lockChoice(db, user, ticketId, desks);
    const { patientId, patientName } = ticket;
    const { departmentId, consultationId, waitingStopId } = choice;
    const time = now().getTime();
    const stationId = await findDoctorForOtherDay(db, choice, time);
    const isReport = consultationId !== null;
    const fromConsultationId = consultationId ?? (await findFollowedVisit(db, ticket, choice));
    const cost = await readCostToday(db, ticket, choice);
    const today = dateInNepal(time);
    const staysFree = !isReport && isFreeOn(today, cost);

    if (waitingStopId !== null) expectChange(await cancelStop(db, waitingStopId));
    const hasSeenNobody = !(await hasSeenDoctor(db, ticketId));
    if (hasSeenNobody) await cancelTicket(db, ticket, 'cancelled');
    if (isReport) await cancelReturnVisit(db, { patientId, ticketId, stationId: choice.stationId });
    const patient = { id: patientId, name: patientName };
    const visit = { patient, stationId, departmentId, startsAt, fromConsultationId, staysFree };
    const toId = await bookFollowUp(db, visit, time);
    if (staysFree) await keepFee(db, cost, { date: today, fromId: ticket.appointmentId, toId });
    if (hasSeenNobody) return { next: null, goTo: null };
    // The visit for a report is free anyway. They may still need the medicine that waited for
    // the doctor, so they get it before they go home.
    const next = await sendOn(db, ticketId, time);
    const stop = await findOpenStop(db, ticketId);
    const place = stop && (await findPlaceOfStop(db, stop.id, today));
    return { next, goTo: place && describePlace(place) };
  });
}

/** Their own doctor, or whoever the screen offered instead. */
async function findDoctorForOtherDay(db, choice, time) {
  const visit = await findOtherDay(db, choice, time);
  if (visit) return visit.stationId;
  throw new ApiError(409, 'no_free_time', 'There is no free time in the next 60 days.');
}

/** The visit that today's appointment follows. In a second clinic it is not about that visit. */
function findFollowedVisit(db, ticket, { departmentId }) {
  if (departmentId !== ticket.departmentId) return null;
  return findEarlierConsultationId(db, ticket.appointmentId);
}

/** The new time replaces the return visit that the doctor booked, so nobody gets two. */
async function cancelReturnVisit(db, visit) {
  const booked = await findReturnVisit(db, visit);
  if (!booked) return;
  expectChange(await changeAppointmentStatus(db, booked.id, { from: 'booked', to: 'cancelled' }));
  await forgetFollowUpDates(db, visit.ticketId);
}

/** What today's visit costs. A fee that was paid on this very ticket is the one that counts. */
async function readCostToday(db, ticket, { departmentId }) {
  const { patientId, id: ticketId } = ticket;
  // Their appointment says nothing about a second department that a doctor sent them to.
  const appointmentId = departmentId === ticket.departmentId ? ticket.appointmentId : null;
  return { ...(await readVisitCost(db, { patientId, departmentId, appointmentId })), ticketId };
}

/**
 * Puts someone who had to choose back in a line, and returns the id of their stop. Who was in
 * the line before gets that very place back, with a missed call if they had one. With
 * `ownDoctorId`, it is the line of their own doctor. Lock the department first.
 */
export async function rejoinLine(db, { ticket, choice, ownDoctorId }, time) {
  const { ticketId, departmentId, leftStopId } = choice;
  if (leftStopId !== null) {
    expectChange(await returnToLine(db, leftStopId));
    return leftStopId;
  }
  const arrival = await findArrivalAfterChoice(db, ticket, choice, time);
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId }, time);
}

/** A missed turn costs the head start, so that patient has the same place as anyone else. */
async function findArrivalAfterChoice(db, ticket, choice, time) {
  const arrival = await findArrival(db, ticket, time);
  if (await wasPutBack(db, ticket.id)) return arrival;
  const { consultationId, reportedAt, sentAt, departmentId } = choice;
  if (consultationId !== null) {
    return { ...arrival, kind: 'lab_return', arrivedAt: reportedAt.getTime(), appointmentAt: null };
  }
  if (departmentId === ticket.departmentId) return arrival;
  return { ...arrival, kind: 'transfer', arrivedAt: sentAt.getTime(), appointmentAt: null };
}

/** Reception may choose for anyone, and a patient only for their own account. */
async function lockChoice(db, { role, accountId }, ticketId, moreDepartments = []) {
  const ticket = await findTicket(db, ticketId);
  if (!ticket || (role === 'patient' && ticket.accountId !== accountId)) {
    throw new ApiError(404, 'not_found', 'We could not find this ticket.');
  }
  // The patient first, because a new time must not clash with their visits in other departments.
  await lockPatient(db, ticket.patientId);
  const seen = await findChoice(db, ticketId, now().getTime());
  const lines = [ticket.departmentId, seen?.departmentId ?? ticket.departmentId];
  await lockDepartments(db, [...lines, ...moreDepartments]);
  // Read again, because a doctor may have come and called them while we waited for the lock.
  const choice = await findChoice(db, ticketId, now().getTime());
  expectChange(choice !== null && choice.departmentId === seen?.departmentId);
  return { ticket, choice };
}
