import { ApiError } from '@/lib/api/ApiError';
import { lockDepartments } from '@/lib/db/lockDepartments';
import { findDepartment, findDepartmentsByKind } from '@/lib/repositories/departments';

/**
 * Locks a clinic and Payment, where every check-in begins, and returns the clinic. The clinic too,
 * because the next number is worked out from its tickets.
 */
export async function lockClinic(db, departmentId) {
  const clinic = await findDepartment(db, departmentId);
  if (clinic?.kind !== 'clinic') {
    throw new ApiError(404, 'not_found', 'We could not find this department.');
  }
  const [payment] = await findDepartmentsByKind(db, 'payment');
  await lockDepartments(db, [clinic.id, payment.id]);
  return clinic;
}
