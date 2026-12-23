import { ApiError } from '@/lib/api/ApiError';
import { isBlocked } from '@/lib/repositories/staff';

/**
 * Stops a press of someone whom an admin blocked a moment ago. The press was allowed when it came
 * in, but then it waited for the lock. Without this, a patient could be called to somebody who is
 * gone, or a desk could open with nobody at it. Lock the department first.
 */
export async function refuseBlocked(db, staffId) {
  if (!(await isBlocked(db, staffId))) return;
  throw new ApiError(401, 'not_signed_in', 'Please sign in first.');
}
