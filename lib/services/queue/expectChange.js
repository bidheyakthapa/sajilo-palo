import { ApiError } from '@/lib/api/ApiError';

/**
 * Stops the action when a change found nothing to change, because someone else was quicker.
 * Inside a transaction this also takes back what the action has already done.
 */
export function expectChange(hasChanged) {
  if (hasChanged) return;
  const message = 'This has just changed. Look at the screen and try again.';
  throw new ApiError(409, 'changed_meanwhile', message);
}
