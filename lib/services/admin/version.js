import { createHash } from 'node:crypto';
import { ApiError } from '@/lib/api/ApiError';

/*
 * Two admins can have the same form open. Without a check, the one who saves last would undo the
 * change of the other without knowing it.
 */

/** A short text that is different as soon as anything in `data` is different. */
export function versionOf(data) {
  return createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 16);
}

/** Stops the save if `data` is no longer what the admin saw. Lock the rows first. */
export function expectVersion(data, version) {
  if (versionOf(data) === version) return;
  const message = 'Someone else has just changed this. Here are the new values. Please try again.';
  throw new ApiError(409, 'changed_by_other', message);
}
