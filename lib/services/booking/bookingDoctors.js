import { hasOwnDoctor } from '@/lib/algorithms/bookedVisits';
import { bookingDoctorOn } from '@/lib/algorithms/bookingDoctor';
import { findBookedVisits } from '@/lib/repositories/bookedVisits';
import { dutyOf, findBookingDuty } from '@/lib/repositories/bookingDuty';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { dateInNepal } from '@/lib/time/clock';
import { weekdayOf } from '@/lib/time/dates';

/**
 * From the days of every doctor in a department, keeps the one doctor who takes the bookings on
 * each date. When the usual doctor is on leave, that is someone else.
 * People who booked before the leave was added keep their time. So these times are taken too, or
 * two patients would come for one.
 */
export async function keepBookingDoctors(db, days, search, time) {
  const { departmentId, exceptAppointmentId } = search;
  const plans = await findDoctorPlans(db, { today: dateInNepal(time), departmentId });
  const findDoctorId = await findBookingDoctors(db, departmentId, plans);
  const withoutDoctor = (await findBookedVisits(db, departmentId, time)).filter(
    (visit) =>
      visit.kind === 'booking' && visit.id !== exceptAppointmentId && !hasOwnDoctor(visit, plans),
  );

  return days
    .filter(({ date, stationId }) => stationId === findDoctorId(date))
    .map((day) => {
      const alsoTaken = withoutDoctor.filter(
        // Those booked with this doctor are in `taken` already.
        ({ date, doctorId }) => date === day.date && doctorId !== day.stationId,
      );
      return { ...day, taken: [...day.taken, ...alsoTaken.map(({ startsAt }) => startsAt)] };
    });
}

/**
 * Returns a function that tells who takes the bookings of a department on a date, or null.
 * `plans` are those of its doctors, from findDoctorPlans.
 */
export async function findBookingDoctors(db, departmentId, plans) {
  const usualDoctors = dutyOf(await findBookingDuty(db), departmentId);
  return (date) => {
    const weekday = weekdayOf(date);
    return bookingDoctorOn(plans, usualDoctors.get(weekday) ?? null, { weekday, date });
  };
}
