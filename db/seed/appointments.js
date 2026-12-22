import { addDays, timeInNepal, weekdayOf } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addTicket } from '@/db/seed/tickets';

const BOOKED_TODAY = [
  { patient: 'Bikash Lama', doctor: 'Dr. Karki', time: '10:45' },
  { patient: 'Anita Gurung', doctor: 'Dr. Karki', time: '11:00' },
  { patient: 'Ram Thapa', doctor: 'Dr. Karki', time: '11:15' },
  { patient: 'Nisha Karki', doctor: 'Dr. Joshi', time: '11:30' },
];

/** Adds the people expected today, and Mohan's eye check on another day. */
export async function seedAppointments(db, today) {
  for (const { patient, doctor, time } of BOOKED_TODAY) {
    await addBooking(db, { patient, doctor, startsAt: timeInNepal(today, time) });
  }
  await addFollowUp(db, today, {
    patient: 'Maya Tamang',
    doctor: 'Dr. Thapa',
    startsAt: timeInNepal(today, '11:10'),
  });

  const eyeDay = await findWorkingDay(db, 'Dr. Lama', today, 1);
  const eyeCheck = { patient: 'Mohan Rai', doctor: 'Dr. Lama' };
  await addBooking(db, { ...eyeCheck, startsAt: timeInNepal(eyeDay, '10:30') });
}

/** Adds a follow-up together with the earlier visit that it follows. */
export async function addFollowUp(db, today, { patient, doctor, startsAt, status = 'booked' }) {
  const earlierDay = await findWorkingDay(db, doctor, today, -1);
  const ticket = await addTicket(db, {
    patient,
    department: 'Medicine',
    visitDate: earlierDay,
    arrivedAt: timeInNepal(earlierDay, '10:30'),
    status: 'done',
  });
  const consultation = await addFinishedVisit(db, {
    ticketId: ticket.id,
    doctor,
    endedAt: timeInNepal(earlierDay, '11:00'),
    minutes: 10,
    summary: 'Gastritis. Eat on time and avoid spicy food.',
  });
  return addAppointment(db, {
    patient,
    doctor,
    startsAt,
    status,
    kind: 'follow_up',
    from_consultation_id: consultation.id,
  });
}

function addBooking(db, booking) {
  return addAppointment(db, { ...booking, kind: 'booking' });
}

async function addAppointment(db, { patient, doctor, startsAt, ...rest }) {
  const { id: patientId } = await findByName(db, 'patients', patient);
  const { id: stationId } = await findByName(db, 'stations', doctor);
  return insertRow(db, 'appointments', {
    patient_id: patientId,
    station_id: stationId,
    starts_at: startsAt,
    ...rest,
  });
}

/** The doctor's nearest working day after today (`step` 1) or before it (`step` -1). */
async function findWorkingDay(db, doctor, today, step) {
  const { id: stationId } = await findByName(db, 'stations', doctor);
  const { rows } = await db.query('SELECT weekday FROM schedules WHERE station_id = $1', [
    stationId,
  ]);
  const weekdays = rows.map((row) => row.weekday);

  let date = addDays(today, step);
  while (!weekdays.includes(weekdayOf(date))) date = addDays(date, step);
  return date;
}
