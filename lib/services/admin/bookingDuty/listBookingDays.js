import { isOnLeave } from '@/lib/algorithms/bookedVisits';
import { getPool } from '@/lib/db/pool';
import { findBookingDuty } from '@/lib/repositories/bookingDuty';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { bookingDoctorOn } from '@/lib/services/admin/bookingDuty/bookingDoctorOn';
import { versionOf } from '@/lib/services/admin/version';
import { dateInNepal, todayInNepal } from '@/lib/time/clock';
import { addDays, weekdayOf } from '@/lib/time/dates';

const WEEK = [0, 1, 2, 3, 4, 5, 6];

/** How far ahead patients can book, so how far ahead a missing doctor matters. */
const DAYS_AHEAD = 30;

/** For each clinic: the booking doctor of every weekday, and the dates when someone else helps. */
export async function listBookingDuty() {
  const today = todayInNepal();
  const clinics = await findDepartmentsByKind(getPool(), 'clinic');
  const plans = await findDoctorPlans(getPool(), { today });
  const duty = await findBookingDuty(getPool());

  return {
    departments: clinics.map(({ id, name }) => {
      const ownPlans = plans.filter(({ departmentId }) => departmentId === id);
      const days = describeWeek(ownPlans, dutyOf(duty, id));
      return {
        id,
        name,
        days,
        version: versionOf(days),
        changes: listChanges(ownPlans, dutyOf(duty, id), today),
      };
    }),
  };
}

/** Each weekday with the chosen doctor, or null, and the doctors who work then. */
export function describeWeek(plans, usualDoctors) {
  return WEEK.map((weekday) => ({
    weekday,
    stationId: usualDoctors.get(weekday) ?? null,
    doctors: plans
      .filter(({ days }) => days.some((day) => day.weekday === weekday))
      .map(({ id, name }) => ({ id, name })),
  }));
}

/** The chosen doctors of one department, by weekday. */
export function dutyOf(duty, departmentId) {
  const own = duty.filter((each) => each.departmentId === departmentId);
  return new Map(own.map(({ weekday, stationId }) => [weekday, stationId]));
}

/** The ids of the doctors who take the bookings today, one for each clinic at most. */
export async function findTodaysBookingDoctors(db, time) {
  const today = dateInNepal(time);
  const weekday = weekdayOf(today);
  const plans = await findDoctorPlans(db, { today });
  const duty = await findBookingDuty(db);
  return duty
    .filter((each) => each.weekday === weekday)
    .map(({ departmentId, stationId }) => {
      const ownPlans = plans.filter((doctor) => doctor.departmentId === departmentId);
      return bookingDoctorOn(ownPlans, stationId, { weekday, date: today });
    });
}

/** The dates when the usual doctor is on leave, with who takes over, or null when nobody can. */
function listChanges(plans, usualDoctors, today) {
  const dates = Array.from({ length: DAYS_AHEAD }, (_, index) => addDays(today, index + 1));
  return dates.flatMap((date) => {
    const weekday = weekdayOf(date);
    const usual = plans.find(({ id }) => id === usualDoctors.get(weekday));
    if (!usual || !isOnLeave(usual.leaves, date)) return [];
    const standInId = bookingDoctorOn(plans, usual.id, { weekday, date });
    const standInName = plans.find(({ id }) => id === standInId)?.name ?? null;
    return [{ date, usualName: usual.name, standInName }];
  });
}
