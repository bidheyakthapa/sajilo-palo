import { ApiError } from '@/lib/api/ApiError';
import { checkPin } from '@/lib/auth/pin';
import { afterWrongPin, minutesToWait } from '@/lib/auth/pinRules';
import { startSession } from '@/lib/auth/session';
import { withTransaction } from '@/lib/db/transaction';
import { lockStaffMember, saveWrongPins } from '@/lib/repositories/staff';
import { now } from '@/lib/time/clock';

/**
 * Signs a staff member in and returns their cookie. The errors are thrown after the
 * transaction, because an error inside it would also undo the counting of the wrong PIN.
 */
export async function signInStaff({ staffNo, pin }) {
  const { cookie, waitMinutes } = await withTransaction((db) => tryPin(db, staffNo, pin));
  if (cookie) return { cookie };
  if (waitMinutes) throw tooManyTries(waitMinutes);

  // It does not say which one is wrong. A patient stranger can still find real staff numbers,
  // because only those must wait. That is fine: the number is no secret, but the PIN is.
  const message = 'Staff number or PIN is not right.';
  throw new ApiError(400, 'wrong_pin', message, { pin: message });
}

async function tryPin(db, staffNo, pin) {
  const staff = await lockStaffMember(db, staffNo);
  if (!staff) return {};

  const waitMinutes = minutesToWait(staff, now());
  if (waitMinutes) return { waitMinutes };

  if (await checkPin(pin, staff.pinHash)) {
    await saveWrongPins(db, staff.id, { wrongPins: 0, lockedUntil: null });
    return { cookie: await startSession(db, { staffId: staff.id }) };
  }

  const time = now();
  const tries = afterWrongPin(staff, time);
  await saveWrongPins(db, staff.id, tries);
  return { waitMinutes: minutesToWait(tries, time) };
}

function tooManyTries(minutes) {
  const message = `Too many tries. Wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`;
  return new ApiError(429, 'too_many_tries', message, { pin: message });
}
