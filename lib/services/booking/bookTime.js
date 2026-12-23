import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { firstName } from '@/lib/firstName';
import { findDepartment } from '@/lib/repositories/departments';
import { insertAppointment } from '@/lib/repositories/patientAppointments';
import { findPatient, lockPatient } from '@/lib/repositories/patients';
import { addClashes, refuseClash } from '@/lib/services/booking/clashes';
import { DAYS_TO_CHOOSE, listFreeDays, takeFreeTime } from '@/lib/services/booking/freeTimes';
import { readVisitCost } from '@/lib/services/booking/visitCost';
import { describeBookingFee, describeFee, feeOn } from '@/lib/services/booking/visitFee';
import { readQueueRules } from '@/lib/services/queue/queueRules';
import { dateInNepal, now } from '@/lib/time/clock';
import { addDays } from '@/lib/time/dates';

/** The days and times that someone in the account can book in a clinic. */
export async function listBookingDays({ accountId }, { patientId, departmentId }) {
  const time = now().getTime();
  const patient = await findPatient(getPool(), patientId);
  refuseOtherAccount(patient, accountId);
  const clinic = await findClinic(getPool(), departmentId);
  const search = searchForBooking(clinic.id, time);
  const days = await listFreeDays(getPool(), search, time);
  const visit = await readCostOfBooking(getPool(), patientId, clinic);
  const daysWithFee = days.map(({ date, times }) => ({ date, times, fee: feeOn(date, visit) }));
  // The price is on each day only when it is not the same on all of them.
  const isFreeAtFirst = clinic.ticketFee > 0 && daysWithFee[0]?.fee === 0;
  const shownDays = isFreeAtFirst ? daysWithFee : daysWithFee.map(({ fee, ...day }) => day);
  return {
    departmentName: clinic.name,
    feeNote: describeBookingFee(days[0]?.date ?? search.fromDate, visit),
    days: await addClashes(getPool(), shownDays, { patient, clinic }, time),
  };
}

/** Books a time for someone in the account. The doctor is the one on booking duty that day. */
export function bookTime({ accountId }, { patientId, departmentId, startsAt }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const patient = await lockPatient(db, patientId);
    refuseOtherAccount(patient, accountId);
    const clinic = await findClinic(db, departmentId);
    await lockDepartments(db, [clinic.id]);

    await refuseClash(db, { patient, clinic, startsAt, isNewBooking: true }, time);
    const stationId = await takeFreeTime(db, searchForBooking(clinic.id, time), startsAt, time);
    const visit = await readCostOfBooking(db, patientId, clinic);
    const id = await insertAppointment(db, {
      patientId,
      stationId,
      startsAt,
      kind: 'booking',
    });
    return {
      id,
      patientName: firstName(patient.name),
      departmentName: clinic.name,
      startsAt,
      feeNote: describeFee(dateInNepal(startsAt), visit),
      lateAfterMinutes: (await readQueueRules(db)).lateAfterMinutes,
    };
  });
}

/** Bookings begin tomorrow. Someone who wants to come today takes a number. */
export function searchForBooking(departmentId, time) {
  const fromDate = addDays(dateInNepal(time), 1);
  return { departmentId, fromDate, dayCount: DAYS_TO_CHOOSE };
}

/** What a new booking costs, before it is saved. */
async function readCostOfBooking(db, patientId, { id: departmentId, ticketFee }) {
  const cost = await readVisitCost(db, { patientId, departmentId });
  return { ...cost, kind: 'booking', ticketFee };
}

function refuseOtherAccount(patient, accountId) {
  if (patient?.accountId === accountId) return;
  throw new ApiError(404, 'not_found', 'We could not find this person.');
}

async function findClinic(db, departmentId) {
  const clinic = await findDepartment(db, departmentId);
  if (clinic?.kind !== 'clinic') {
    throw new ApiError(404, 'not_found', 'We could not find this department.');
  }
  return clinic;
}
