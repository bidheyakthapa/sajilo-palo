import { getPool } from '@/lib/db/pool';
import { findDepartmentsByKind } from '@/lib/repositories/departments';
import { findDoctorsToday } from '@/lib/repositories/doctorsToday';
import { listClinics } from '@/lib/services/checkIn/walkIns';
import { describeDoctor } from '@/lib/services/hospital/describeDoctor';
import { describeOpening } from '@/lib/services/hospital/describeOpening';
import { clockInNepal, now, todayInNepal } from '@/lib/time/clock';

/** Everything on the hospital page: opening times, and each department with its doctors. */
export async function readHospital() {
  const clock = clockInNepal(now());
  const clinics = await findDepartmentsByKind(getPool(), 'clinic');
  const doctors = await findDoctorsToday(getPool(), todayInNepal());
  const waits = new Map((await listClinics()).map((clinic) => [clinic.id, clinic]));

  return {
    ...describeOpening({ clinics, doctors, clock }),
    departments: clinics.map(({ id, name, ticketFee }) => ({
      id,
      name,
      ticketFee,
      waitMinutes: waits.get(id).waitMinutes,
      problem: waits.get(id).problem,
      doctors: doctors
        .filter(({ departmentId }) => departmentId === id)
        .map((doctor) => describeDoctor(doctor, clock)),
    })),
  };
}
