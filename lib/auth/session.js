import { createHash, randomBytes } from 'node:crypto';
import { makeSessionCookie, readSessionToken } from '@/lib/auth/sessionCookie';
import { getPool } from '@/lib/db/pool';
import { deleteSession, findSessionUser, insertSession } from '@/lib/repositories/sessions';
import { openHospital } from '@/lib/services/openHospital';
import { now } from '@/lib/time/clock';

const PATIENT_HOURS = 30 * 24;
const SHIFT_HOURS = 12;
const HOUR = 60 * 60 * 1000;

/**
 * Finds who is signed in, from the cookie on the request. Returns null for nobody.
 * A patient has { role: 'patient', name, accountId }.
 * Staff have { role, name, staffId, departmentId, stationId, stationName }.
 * Inside a transaction, give its `db` too, and call openHospital before the transaction.
 */
export async function findSignedInUser(request, db) {
  const token = readSessionToken(request);
  if (!token) return null;

  // Every page and route asks this first, so the first person of the day opens the hospital.
  // It must come before the search, or a desk from yesterday would still look taken.
  if (!db) await openHospital();
  return findSessionUser(db ?? getPool(), hashToken(token), now());
}

/**
 * Signs someone in and returns the cookie to send to the browser.
 * Give `accountId` for a patient, or `staffId` for a staff member.
 */
export async function startSession(db, { accountId, staffId }) {
  const hours = staffId ? SHIFT_HOURS : PATIENT_HOURS;
  const token = randomBytes(32).toString('hex');
  await insertSession(db, {
    tokenHash: hashToken(token),
    accountId,
    staffId,
    expiresAt: new Date(now().getTime() + hours * HOUR),
  });
  return makeSessionCookie(token, hours);
}

/** Makes the cookie on this request useless, even if someone copied it. */
export async function endSession(db, request) {
  await deleteSession(db, hashToken(readSessionToken(request)));
}

// A quick hash is enough here. A PIN can be guessed, but 32 random bytes cannot.
function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
