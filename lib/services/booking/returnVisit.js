import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { firstName } from '@/lib/firstName';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDoctorDays } from '@/lib/repositories/doctorDays';
import { findVisitsOfPatient, insertAppointment } from '@/lib/repositories/patientAppointments';
import { lockPatient } from '@/lib/repositories/patients';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { findTicket } from '@/lib/repositories/tickets';
import { listTimesOfVisit, takeTimeForVisit } from '@/lib/services/booking/doctorChoice';
import { dateInNepal, formatShortDate, formatTime, now } from '@/lib/time/clock';
import { yearNote } from '@/lib/time/planAhead';

const DAYS_BEFORE_AWAY = 7;

/** The free times to come back with a report that took days. `id` is the ticket that waits. */
export async function listReturnTimes(user, { id, doctorId }) {
  const time = now().getTime();
  const visit = await findReturnVisit(getPool(), user, id, time);
  return listTimesOfVisit(getPool(), visit, doctorId, time);
}

/** Books the return visit. The ticket goes on waiting, because that makes the visit free. */
export function bookReturnVisit(user, { id, startsAt, doctorId }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const visit = await lockReturnVisit(db, user, id, time);
    await saveReturnVisit(db, visit, { startsAt, doctorId }, time);
  });
}

/** Saves a time for a visit that lockReturnVisit gave. */
export async function saveReturnVisit(db, visit, choice, time) {
  const stationId = await takeTimeForVisit(db, visit, choice, time);
  await insertAppointment(db, {
    patientId: visit.patientId,
    stationId,
    startsAt: choice.startsAt,
    kind: visit.kind,
    fromConsultationId: visit.consultationId,
  });
}

/** Locks the patient and the lines that a check-in changes, and then reads the visit again. */
export async function lockReturnVisit(db, user, id, time) {
  const { patientId, departmentId } = await findReturnVisit(db, user, id, time);
  await lockPatient(db, patientId);
  const [payment] = await findDepartmentsByKind(db, 'payment');
  await lockDepartments(db, [departmentId, payment.id]);
  return findReturnVisit(db, user, id, time);
}

/**
 * The visit that a ready report needs, in the shape that doctorChoice takes. A patient can only
 * reach their own family, and reception everyone, because not everyone has a phone.
 */
async function findReturnVisit(db, user, ticketId, time) {
  const ticket = await findTicket(db, ticketId);
  const isAllowed = user.role === 'reception' || ticket?.accountId === user.accountId;
  if (!ticket || !isAllowed) {
    throw new ApiError(404, 'not_found', 'We could not find this visit.');
  }
  const report = await findReadyReport(db, ticket);
  await refuseSecondReturn(db, ticket, report, time);

  const { departmentId, stationId } = report;
  const clinic = await findDepartment(db, departmentId);
  return {
    kind: 'follow_up',
    patientId: ticket.patientId,
    patientName: ticket.patientName,
    departmentId,
    departmentName: clinic.name,
    slotMinutes: clinic.slotMinutes,
    stationId,
    doctorName: report.doctorName,
    consultationId: report.consultationId,
    isDoctorAway: await isAwayForLong(db, stationId, time),
    isAfterReport: true,
  };
}

async function findReadyReport(db, ticket) {
  const isWaiting = ticket.status === 'waiting_report';
  const report = isWaiting ? await findReportProgress(db, ticket.id) : null;
  if (!report) {
    throw new ApiError(409, 'no_return_visit', 'There is no report to come back for.');
  }
  if (report.missingCount > 0) {
    throw new ApiError(409, 'not_ready', 'The report is not ready yet.');
  }
  return report;
}

async function refuseSecondReturn(db, { patientId, patientName }, report, time) {
  const today = dateInNepal(time);
  const visits = await findVisitsOfPatient(db, { patientId, today });
  const own = visits.find(
    ({ status, fromConsultationId }) =>
      status === 'booked' && fromConsultationId === report.consultationId,
  );
  if (!own) return;
  const date = `${formatShortDate(own.startsAt)}${yearNote(own.startsAt, today)}`;
  const when = `${date} at ${formatTime(own.startsAt)}`;
  const message = `${firstName(patientName)} already has a time for this report, on ${when}.`;
  throw new ApiError(409, 'already_booked', message);
}

/** There is no day planned yet, so a doctor is away when they do not work in the next week. */
async function isAwayForLong(db, stationId, time) {
  const today = dateInNepal(time);
  const week = { stationId, fromDate: today, dayCount: DAYS_BEFORE_AWAY, today };
  return (await findDoctorDays(db, week)).length === 0;
}
