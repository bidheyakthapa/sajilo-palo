import { isWorking } from '@/lib/algorithms/leastWork';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { insertPayment } from '@/lib/repositories/payments';
import { findMedicinesToGive } from '@/lib/repositories/prescriptions';
import { hasPriority } from '@/lib/repositories/priorities';
import { findReportProgress } from '@/lib/repositories/reportProgress';
import { hasChosenOtherDay } from '@/lib/repositories/returnVisits';
import { findPlaceOfStop, findStopById } from '@/lib/repositories/stopDetails';
import { changeTicketStatus, findTicket } from '@/lib/repositories/tickets';
import { chooseNextPlace, describeNextPlace } from '@/lib/services/lab/chooseNextPlace';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine, joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Sends a patient who is in no line to their next place, and returns the words for the staff.
 * Lock the departments from findNextDepartments first.
 */
export async function sendOn(db, ticketId, time) {
  const today = dateInNepal(time);
  const ticket = await findTicket(db, ticketId);
  const report = await findReportProgress(db, ticketId);
  const medicines = await findMedicinesToGive(db, [ticketId]);
  const doctors = await findDoctorsHere(db, report, time);

  const place = chooseNextPlace({ report, medicines, ...doctors, today });
  const isPriority = await hasPriority(db, ticket.patientId, today);
  const stopId = await goToPlace(db, { place, ticketId, report, isPriority }, time);
  const goTo = stopId && describePlace(await findPlaceOfStop(db, stopId, today));
  return describeNextPlace({ place, code: ticket.code, goTo, report });
}

/** The departments where `sendOn` may send a patient. */
export async function findNextDepartments(db, ticketId) {
  const desks = await Promise.all(
    ['payment', 'pharmacy'].map((kind) => findDepartmentsByKind(db, kind)),
  );
  const report = await findReportProgress(db, ticketId);
  const deskIds = desks.flat().map(({ id }) => id);
  return report ? [report.departmentId, ...deskIds] : deskIds;
}

/** The same for the patient at a desk. The desk's own department is not in the list. */
export async function findDepartmentsAfterStop(db, stopId) {
  const stop = await findStopById(db, stopId);
  return stop ? findNextDepartments(db, stop.ticketId) : [];
}

/** Who can still see the report today. It is nobody once the patient has chosen another day. */
async function findDoctorsHere(db, report, time) {
  if (report === null || (await hasChosenOtherDay(db, report.consultationId))) {
    return { isDoctorHere: false, isOtherDoctorHere: false };
  }
  const { stations } = await readDepartmentLine(db, report.departmentId, time);
  const here = stations.filter((doctor) => isStillHere(doctor, time));
  return {
    isDoctorHere: here.some(({ id }) => id === report.stationId),
    isOtherDoctorHere: here.some(({ id }) => id !== report.stationId),
  };
}

/** After the end of their day, a doctor stays only while they have patients. */
function isStillHere(doctor, time) {
  const hasPatients = doctor.currentPatient !== null || doctor.waiting.length > 0;
  return isWorking(doctor) && (time < doctor.endsAt || hasPatients);
}

/** Returns the new stop's id, or null when the patient joins no line. */
async function goToPlace(db, { place, ticketId, report, isPriority }, time) {
  if (place === 'doctor') return returnToDoctor(db, { ticketId, report, isPriority }, time);
  if (place === 'payment') await insertPayment(db, { ticketId, reason: 'pharmacy' });
  if (place === 'payment' || place === 'pharmacy') {
    return joinDeskLine(db, { ticketId, kind: place, isPriority }, time);
  }
  if (place === 'home') await finishTicket(db, ticketId, 'done');
  // For 'choose' the ticket stays active in no line, and that is how the phone knows it.
  // The ticket stays open until the return visit is checked in. That is what makes it free.
  if (place === 'home_until_return') await finishTicket(db, ticketId, 'waiting_report');
  return null;
}

function returnToDoctor(db, { ticketId, report, isPriority }, time) {
  const { departmentId, stationId: ownDoctorId } = report;
  const arrival = { kind: 'lab_return', arrivedAt: time, appointmentAt: null, isPriority };
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId }, time);
}

async function finishTicket(db, ticketId, to) {
  expectChange(await changeTicketStatus(db, ticketId, { from: 'active', to }));
}
