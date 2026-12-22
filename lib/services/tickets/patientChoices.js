import { ApiError } from '@/lib/api/ApiError';
import { chooseStation } from '@/lib/algorithms/leastWork';
import { withTransaction } from '@/lib/db/transaction';
import { findEarlierConsultationId, insertFollowUp } from '@/lib/repositories/appointments';
import { findVisitsOfTicket } from '@/lib/repositories/consultations';
import { readDepartmentLine } from '@/lib/repositories/departmentLine';
import { findStation } from '@/lib/repositories/stations';
import { moveStop } from '@/lib/repositories/stops';
import { expectFreeTime } from '@/lib/services/booking/freeTimes';
import { closeVisit } from '@/lib/services/checkIn/closeVisit';
import { expectChange } from '@/lib/services/queue/expectChange';
import { lockOwnStop } from '@/lib/services/tickets/ownStop';
import { letOthersGoFirst } from '@/lib/services/queue/missedCall';
import { now } from '@/lib/time/clock';

/** A called patient needs more time. Two people go first, and it does not count as a miss. */
export function askForMoreTime(user, ticketId) {
  return withTransaction(async (db) => {
    const { stop } = await lockOwnStop(db, user, ticketId);
    if (stop?.status !== 'called') {
      throw new ApiError(409, 'not_called', 'You are not being called now.');
    }
    await letOthersGoFirst(db, stop, now().getTime(), { isMiss: false });
  });
}

/** The doctor has left, and the patient wants to see another one today. */
export function seeOtherDoctor(user, ticketId) {
  return withTransaction(async (db) => {
    const { stop } = await lockLineOfAbsentDoctor(db, user, ticketId);
    const time = now().getTime();
    const { stations } = await readDepartmentLine(db, stop.departmentId, time);
    const patient = stations
      .flatMap(({ waiting }) => waiting)
      .find(({ id }) => id === stop.id);
    const station = chooseStation(patient, stations, time, { canRunLate: true });
    if (!station) {
      const message = 'No other doctor is here now. Please choose another day.';
      throw new ApiError(409, 'no_other_doctor', message);
    }
    expectChange(await moveStop(db, stop.id, station.id));
  });
}

/** The doctor has left, and the patient comes back to them at `startsAt` on another day. */
export function comeAnotherDay(user, { id: ticketId, startsAt }) {
  return withTransaction(async (db) => {
    const { ticket, stop, doctor } = await lockLineOfAbsentDoctor(db, user, ticketId);
    await expectFreeTime(db, doctor, startsAt);
    const [lastVisit] = await findVisitsOfTicket(db, ticketId);
    const fromConsultationId =
      lastVisit?.id ?? (await findEarlierConsultationId(db, ticket.appointmentId));

    await closeVisit(db, ticket, stop, 'cancelled');
    const { patientId } = ticket;
    await insertFollowUp(db, { patientId, stationId: doctor.id, startsAt, fromConsultationId });
  });
}

async function lockLineOfAbsentDoctor(db, user, ticketId) {
  const { ticket, stop } = await lockOwnStop(db, user, ticketId);
  const doctor = stop?.status === 'waiting' ? await findStation(db, stop.stationId) : null;
  if (doctor?.kind !== 'clinic' || doctor.status !== 'closed') {
    throw new ApiError(409, 'doctor_is_here', 'Your doctor is here. Please stay in the line.');
  }
  return { ticket, stop, doctor };
}
