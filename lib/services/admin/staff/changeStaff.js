import { ApiError } from '@/lib/api/ApiError';
import { DESK_ROLES } from '@/lib/auth/places';
import { hashPin } from '@/lib/auth/pin';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import {
  blockStaffMember,
  findOtherStaff,
  lockActiveAdmins,
  lockStaffById,
  savePin,
} from '@/lib/repositories/staff';
import { askFirst } from '@/lib/services/admin/askFirst';
import {
  closeDeskOfStaff,
  describeClosing,
  lockDeskOfStaff,
} from '@/lib/services/admin/desks/closeDesk';
import { insertNewStaff } from '@/lib/services/admin/staff/insertNewStaff';
import { now } from '@/lib/time/clock';

/** Everyone who is not a doctor. */
export async function listStaff() {
  return { staff: await findOtherStaff(getPool()) };
}

export async function addStaff({ staffNo, pin, name, role }) {
  const pinHash = await hashPin(pin);
  const id = await withTransaction((db) => insertNewStaff(db, { staffNo, name, role, pinHash }));
  return { id };
}

/**
 * Gives a new PIN to someone who forgot theirs. Someone who is blocked can then work again, so
 * the admin must say that with `letsBackIn`.
 */
export async function giveNewPin({ id, pin, letsBackIn }) {
  const pinHash = await hashPin(pin);
  await withTransaction(async (db) => {
    const person = await findPerson(db, id);
    if (person.isBlocked && !letsBackIn) {
      const message = `${person.name} has left and is blocked. Choose "Let them back in" first.`;
      throw new ApiError(409, 'blocked', message);
    }
    await savePin(db, id, pinHash);
  });
}

/** Blocks someone who has left. They are signed out at once, and their desk closes. */
export function blockStaff({ id, agreedTo }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    // Two admins could block each other at the same moment. The lock lets only one of them do it.
    const adminIds = await lockActiveAdmins(db);
    const person = await findPerson(db, id);
    refuseBlocking(person, adminIds);

    const desk = DESK_ROLES.includes(person.role) ? await lockDeskOfStaff(db, person) : null;
    const signedOut = `${person.name} is signed out at once and cannot sign in again.`;
    const closing = desk ? await describeClosing(db, desk, time) : [];
    const asked = askFirst([signedOut, ...closing], agreedTo);
    if (asked) return asked;

    if (desk) await closeDeskOfStaff(db, desk, time);
    await blockStaffMember(db, id);
    return { question: null };
  });
}

function refuseBlocking({ id, name, role, isBlocked }, adminIds) {
  if (isBlocked) throw new ApiError(409, 'already_blocked', `${name} is already blocked.`);
  if (role === 'doctor') {
    const message = 'Open the Doctors page to say that a doctor has left.';
    throw new ApiError(409, 'is_doctor', message);
  }
  if (adminIds.length === 1 && adminIds[0] === id) {
    const message = `${name} is the only admin. Add another admin first.`;
    throw new ApiError(409, 'last_admin', message);
  }
}

async function findPerson(db, id) {
  const person = await lockStaffById(db, id);
  if (!person) throw new ApiError(404, 'not_found', 'We could not find this person.');
  return person;
}
