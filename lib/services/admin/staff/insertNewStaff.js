import { ApiError } from '@/lib/api/ApiError';
import { findStaffName, insertStaff } from '@/lib/repositories/staff';

/** Adds a person and returns their id. The staff number must be new, also if someone left. */
export async function insertNewStaff(db, person) {
  const id = await insertStaff(db, person);
  if (id !== null) return id;
  const name = await findStaffName(db, person.staffNo);
  const message = `${person.staffNo} is the number of ${name}. Choose another.`;
  throw new ApiError(409, 'staff_number_taken', message, { staffNo: message });
}
