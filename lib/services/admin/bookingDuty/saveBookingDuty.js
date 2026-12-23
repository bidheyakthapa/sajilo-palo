import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { withTransaction } from '@/lib/db/transaction';
import { findBookingDuty, saveBookingDoctor } from '@/lib/repositories/bookingDuty';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { describeWeek, dutyOf } from '@/lib/services/admin/bookingDuty/listBookingDays';
import { expectClinic } from '@/lib/services/admin/doctors/lockDoctor';
import { expectVersion, versionOf } from '@/lib/services/admin/version';
import { todayInNepal } from '@/lib/time/clock';
import { WEEKDAYS } from '@/lib/time/weekdays';

/**
 * Chooses who takes the bookings of a department on each weekday. People who are already booked
 * keep their doctor and time. Returns the new `version` for the open form.
 */
export async function saveBookingDuty({ departmentId, version, days }) {
  return withTransaction(async (db) => {
    await expectClinic(db, departmentId);
    await lockDepartments(db, [departmentId]);
    const plans = await findDoctorPlans(db, { today: todayInNepal(), departmentId });
    const readWeek = async () =>
      describeWeek(plans, dutyOf(await findBookingDuty(db), departmentId));
    const week = await readWeek();
    expectVersion(week, version);

    for (const [index, { weekday, stationId }] of days.entries()) {
      const { doctors } = week.find((day) => day.weekday === weekday);
      if (stationId !== null && !doctors.some(({ id }) => id === stationId)) {
        const message = `Choose a doctor who works on ${WEEKDAYS[weekday]}.`;
        throw new ApiError(409, 'not_at_work', message, { [`days.${index}.stationId`]: message });
      }
      await saveBookingDoctor(db, { departmentId, weekday, stationId });
    }
    return { version: versionOf(await readWeek()) };
  });
}
