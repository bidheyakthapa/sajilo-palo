import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { hasPaidFee } from '@/lib/repositories/payments';
import { findActiveCode, findTicket } from '@/lib/repositories/tickets';
import { findWalkInProblem } from '@/lib/services/checkIn/walkIns';
import { firstName } from '@/lib/firstName';
import { findOwnStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { dateInNepal, now } from '@/lib/time/clock';

/**
 * The departments where a doctor can send the patient on the screen. `needsFee` says whether
 * the patient must pay there first. If they cannot go there, `problem` says why.
 */
export async function listTransferChoices(user, stopId) {
  const db = getPool();
  const time = now().getTime();
  const station = await findOwnStation(db, user);
  const stop = await findStopOnScreen(db, station, stopId);
  const clinics = await findDepartmentsByKind(db, 'clinic');
  const others = clinics.filter(({ id }) => id !== station.departmentId);
  return Promise.all(others.map((clinic) => describeTransfer(db, stop, clinic, time)));
}

/** The chosen department. It checks everything again, because the line may have changed. */
export async function findTransfer(db, station, stop, clinicId, time) {
  const clinic = await findDepartment(db, clinicId);
  if (clinic?.kind !== 'clinic' || clinic.id === station.departmentId) {
    throw transferError('Choose another department.');
  }
  const choice = await describeTransfer(db, stop, clinic, time);
  if (choice.problem) throw transferError(choice.problem);
  return { ...choice, clinic };
}

async function describeTransfer(db, stop, clinic, time) {
  return {
    id: clinic.id,
    name: clinic.name,
    needsFee: await needsFee(db, stop, clinic, dateInNepal(time)),
    problem: await findProblem(db, stop, clinic, time),
  };
}

/** Nothing to pay in the clinic of their own ticket, or where they have paid today. */
async function needsFee(db, stop, clinic, today) {
  const ticket = await findTicket(db, stop.ticketId);
  if (clinic.ticketFee === 0 || clinic.id === ticket.departmentId) return false;
  const visit = { patientId: stop.patientId, departmentId: clinic.id, today, isFollowUp: false };
  return !(await hasPaidFee(db, visit));
}

async function findProblem(db, stop, clinic, time) {
  const { stations } = await readDepartmentLine(db, clinic.id, time);
  const problem = findWalkInProblem(clinic, stations, time);
  // Near closing time a doctor still sees them, because they are in the hospital already.
  if (problem?.code === 'no_doctor_today') return problem.message;

  const code = await findActiveCode(db, stop.patientId, clinic.id);
  if (code === null || code === stop.code) return null;
  return `${firstName(stop.patientName)} already has number ${code} in ${clinic.name}.`;
}

function transferError(message) {
  return new ApiError(409, 'cannot_send', message, { sendToId: message });
}
