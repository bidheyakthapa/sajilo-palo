import { findSettings } from '@/lib/repositories/settings';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDuePayments, markPayments } from '@/lib/repositories/payments';
import { hasPriority } from '@/lib/repositories/priorities';
import { finishStop } from '@/lib/repositories/stopChanges';
import { findPlaceOfStop, findStopById } from '@/lib/repositories/stopDetails';
import { findTicket } from '@/lib/repositories/tickets';
import { joinDoctorAfterCheckIn } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { placeAfterPaying } from '@/lib/services/counter/describePayments';
import { atStation, findStopOnScreen } from '@/lib/services/queue/atStation';
import { callNext } from '@/lib/services/queue/callNext';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine, joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Marks everything that a patient owes as 'paid' or 'free', sends them to their next line and
 * calls the next patient. Returns where the clerk should send them.
 */
export function settlePayment(user, { stopId, status }) {
  const work = async (db, station, time) => {
    const stop = await findStopOnScreen(db, station, stopId);
    const payments = await findDuePayments(db, [stop.ticketId]);
    expectChange(payments.length > 0);

    const today = dateInNepal(time);
    const freeDays = Number((await findSettings(db)).free_follow_up_days);
    const mark = { status, staffId: user.staffId, time, today, freeDays };
    expectChange(
      await markPayments(
        db,
        payments.map(({ id }) => id),
        mark,
      ),
    );
    expectChange(await finishStop(db, stop.id, time));

    const nextStopId = await joinNextLine(db, stop, payments, time);
    await callNext(db, station, time);
    // With no next line, their own doctor has gone home. Reception asks what they want.
    const place = nextStopId && (await findPlaceOfStop(db, nextStopId, today));
    return { code: stop.code, goTo: place ? describePlace(place) : 'reception' };
  };
  return atStation(user, work, (db) => findNextDepartment(db, stopId));
}

/** The department where the patient goes next must be locked too. */
async function findNextDepartment(db, stopId) {
  const stop = await findStopById(db, stopId);
  const payments = stop ? await findDuePayments(db, [stop.ticketId]) : [];
  if (payments.length === 0) return [];

  const kind = placeAfterPaying(payments);
  if (kind === 'clinic') return [findFee(payments).departmentId];
  return (await findDepartmentsByKind(db, kind)).map(({ id }) => id);
}

async function joinNextLine(db, stop, payments, time) {
  const { ticketId } = stop;
  const ticket = await findTicket(db, ticketId);
  const isPriority = await hasPriority(db, ticket.patientId, dateInNepal(time));
  const kind = placeAfterPaying(payments);
  if (kind !== 'clinic') return joinDeskLine(db, { ticketId, kind, isPriority }, time);

  const { departmentId } = findFee(payments);
  if (departmentId === ticket.departmentId) return joinDoctorAfterCheckIn(db, ticketId, time);

  // A doctor sent them to a second clinic. Their place there counts from when they were sent.
  const arrivedAt = stop.joinedAt.getTime();
  const arrival = { kind: 'transfer', arrivedAt, appointmentAt: null, isPriority };
  return joinDoctorLine(db, { ticketId, departmentId, arrival, ownDoctorId: null }, time);
}

function findFee(payments) {
  return payments.find(({ reason }) => reason === 'ticket');
}
