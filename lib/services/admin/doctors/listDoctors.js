import { getPool } from '@/lib/db/pool';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDoctorPlans } from '@/lib/repositories/doctorPlans';
import { findRooms } from '@/lib/repositories/rooms';
import { findTodaysBookingDoctors } from '@/lib/services/admin/bookingDuty/listBookingDays';
import { formOf } from '@/lib/services/admin/doctors/saveDoctor';
import { versionOf } from '@/lib/services/admin/version';
import { now, todayInNepal } from '@/lib/time/clock';

/** Every doctor with their plan, and the departments and rooms to choose from. */
export async function listDoctors() {
  const today = todayInNepal();
  const doctors = await findDoctorPlans(getPool(), { today });
  const clinics = await findDepartmentsByKind(getPool(), 'clinic');
  const bookingDoctorIds = await findTodaysBookingDoctors(getPool(), now().getTime());

  return {
    today,
    departments: clinics.map(({ id, name }) => ({ id, name })),
    rooms: await findRooms(getPool()),
    doctors: doctors.map((doctor) => ({
      ...doctor,
      departmentName: clinics.find(({ id }) => id === doctor.departmentId).name,
      takesBookingsToday: bookingDoctorIds.includes(doctor.id),
      version: versionOf(formOf(doctor)),
    })),
  };
}
