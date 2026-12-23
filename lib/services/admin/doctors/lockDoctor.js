import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { findDepartment } from '@/lib/repositories/departments';
import { findDoctorPlan } from '@/lib/repositories/doctorPlans';
import { expectChange } from '@/lib/services/queue/expectChange';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Locks the department of a doctor, and the one they move to, and returns the doctor. The same
 * lock is taken to book a time and to call a patient, so nobody can be missed in the counts.
 */
export async function lockDoctor(db, id, time, newDepartmentId) {
  const today = dateInNepal(time);
  const doctor = await findDoctorPlan(db, { today, id });
  if (!doctor) throw new ApiError(404, 'not_found', 'We could not find this doctor.');
  if (newDepartmentId) await expectClinic(db, newDepartmentId);

  const { departmentId } = doctor;
  await lockDepartments(db, [departmentId, newDepartmentId ?? departmentId]);
  // Read again, because it may have changed while we waited for the lock.
  const lockedDoctor = await findDoctorPlan(db, { today, id });
  expectChange(lockedDoctor.departmentId === departmentId);
  return lockedDoctor;
}

/** Doctors work in clinics only, never at the payment windows or the lab. */
export async function expectClinic(db, departmentId) {
  const department = await findDepartment(db, departmentId);
  if (department?.kind === 'clinic') return;
  const message = 'Choose a department.';
  throw new ApiError(400, 'no_such_department', message, { departmentId: message });
}
