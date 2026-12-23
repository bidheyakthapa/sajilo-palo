import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { firstName } from '@/lib/firstName';
import { changeAppointmentStatus, findTodaysAppointment } from '@/lib/repositories/appointments';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';
import { lockPatient } from '@/lib/repositories/patients';
import { insertTicketFee } from '@/lib/repositories/payments';
import { hasPriority } from '@/lib/repositories/priorities';
import { findEarlierTicket, settleReportTicket } from '@/lib/repositories/returnVisits';
import { findActiveCode, insertTicket } from '@/lib/repositories/tickets';
import { findReadyReturn } from '@/lib/services/booking/readyReturn';
import { isAlreadyFree } from '@/lib/services/booking/visitCost';
import { describeNumberInUse } from '@/lib/services/checkIn/describeNumberInUse';
import { findWhoIsAway } from '@/lib/services/checkIn/doctorAway';
import { findWalkInProblem } from '@/lib/services/checkIn/walkIns';
import { joinDoctorAfterCheckIn } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine } from '@/lib/services/queue/joinLine';
import { sayDoctorsAreAway } from '@/lib/sayDoctorsAreAway';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Gives a patient a number and puts them in their first line. Returns { ticketId, stopId }.
 * An appointment they have in this department today is used by itself.
 * Reception may still add someone when walk-ins have stopped, but a doctor must still be here.
 * With `acceptsOtherDoctor`, a follow-up may see someone else because their doctor is away.
 * With `acceptsFee`, someone pays for a normal number although a free visit waits for them.
 */
export async function checkIn(db, visit, time) {
  const { patientId, departmentId, byReception, acceptsOtherDoctor, acceptsFee } = visit;
  const patient = await lockPatient(db, patientId);
  const clinic = await findDepartment(db, departmentId);
  if (!patient || clinic?.kind !== 'clinic') {
    throw new ApiError(404, 'not_found', 'We could not find this person or department.');
  }
  // The clinic too, because the next number is worked out from its tickets.
  const [payment] = await findDepartmentsByKind(db, 'payment');
  await lockDepartments(db, [clinic.id, payment.id]);

  const today = dateInNepal(time);
  const appointment = await findTodaysAppointment(db, { patientId, departmentId, today });
  await refuseSecondNumber(db, patient, clinic);
  if (!appointment) await refuseIfNobodyCanHelp(db, { patient, clinic, byReception }, time);
  const isDoctorAway =
    appointment !== null &&
    (await refuseIfDoctorAway(db, { clinic, appointment, acceptsOtherDoctor }, time));

  const ticketId = await insertTicket(db, {
    patientId,
    clinic,
    visitDate: today,
    // They said that another doctor is fine. From now on it is a booking, which is for any
    // doctor and keeps its time. So nobody asks them the same again after they pay.
    kind: isDoctorAway ? 'booking' : (appointment?.kind ?? 'walk_in'),
    appointmentId: appointment?.id ?? null,
    time,
  });
  if (appointment) {
    const arrival = { from: 'booked', to: 'arrived' };
    expectChange(await changeAppointmentStatus(db, appointment.id, arrival));
  }

  if (await isVisitFree(db, { patientId, clinic, appointment, today })) {
    return { ticketId, stopId: await joinDoctorAfterCheckIn(db, ticketId, time) };
  }
  if (!acceptsFee) await refuseIfReportReady(db, patient, clinic);
  await insertTicketFee(db, { ticketId, clinic });
  const isPriority = await hasPriority(db, patientId, today);
  return {
    ticketId,
    stopId: await joinDeskLine(db, { ticketId, kind: 'payment', isPriority }, time),
  };
}

async function refuseSecondNumber(db, patient, clinic) {
  const code = await findActiveCode(db, patient.id, clinic.id);
  if (!code) return;
  throw new ApiError(409, 'already_has_number', describeNumberInUse(patient, clinic, code));
}

/** For a walk-in. Reception may add someone late, but only while a doctor is still here. */
async function refuseIfNobodyCanHelp(db, { patient, clinic, byReception }, time) {
  const { stations } = await readDepartmentLine(db, clinic.id, time);
  const problem = findWalkInProblem(clinic, stations, time);
  if (problem && !(problem.code === 'walk_ins_stopped' && byReception)) {
    // Reception cannot book a time for someone, so it hears what to tell them.
    const advice = patient.accountId ? 'can book a time on a phone' : 'can come on another day';
    const message = byReception ? `${problem.reason} The patient ${advice}.` : problem.message;
    throw new ApiError(409, problem.code, message);
  }
}

/**
 * Nobody pays for a visit that cannot take place. The system never sends a follow-up to a new
 * doctor by itself. A person must choose that, and only while another doctor is here. Returns
 * whether they chose it.
 */
async function refuseIfDoctorAway(db, { clinic, appointment, acceptsOtherDoctor }, time) {
  const { kind, stationId: doctorId, stationName, startsAt } = appointment;
  const visit = { kind, doctorId, departmentId: clinic.id, startsAt };
  const { isDoctorAway, hasOtherDoctor } = await findWhoIsAway(db, visit, time);
  if (!isDoctorAway || (acceptsOtherDoctor && hasOtherDoctor)) return isDoctorAway;

  const message = hasOtherDoctor
    ? `${stationName} is away today. Choose another doctor or another day.`
    : `${sayDoctorsAreAway(clinic.name)}. Please pick another day.`;
  throw new ApiError(409, 'doctor_away', message);
}

/** Nobody should pay by mistake while a free visit waits for them. They may still choose to. */
async function refuseIfReportReady(db, patient, clinic) {
  const report = await findReadyReturn(db, { patientId: patient.id, departmentId: clinic.id });
  if (!report) return;
  const message = `${firstName(patient.name)}'s report is ready. The visit with ${report.doctorName} is free.`;
  throw new ApiError(409, 'report_ready', message);
}

async function isVisitFree(db, { patientId, clinic, appointment, today }) {
  if (appointment && (await isReturnForReport(db, appointment.id))) return true;
  if (clinic.ticketFee === 0) return true;
  const appointmentId = appointment?.id;
  return isAlreadyFree(db, { patientId, departmentId: clinic.id, appointmentId, today });
}

/** Whether the earlier visit still waits for a report, or for the patient to come back for it. */
async function isReturnForReport(db, appointmentId) {
  const earlier = await findEarlierTicket(db, appointmentId);
  if (earlier?.status !== 'waiting_report') return false;
  await settleReportTicket(db, earlier.id);
  return true;
}
