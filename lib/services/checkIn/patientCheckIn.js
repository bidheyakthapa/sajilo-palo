import { ApiError } from '@/lib/api/ApiError';
import { hasFreshScan } from '@/lib/auth/scanCookie';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { findFamily } from '@/lib/repositories/patients';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { findWhoIsAway } from '@/lib/services/checkIn/doctorAway';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { ageOf } from '@/lib/time/age';
import { now, todayInNepal } from '@/lib/time/clock';

/** What the "Take a number" pages need: the family, and whether the code was scanned. */
export async function prepareCheckIn({ accountId }, request) {
  const family = await findFamily(getPool(), accountId, todayInNepal());
  return {
    hasScanned: hasFreshScan(request, now()),
    people: await Promise.all(family.map(describePerson)),
  };
}

async function describePerson({ birthYear, ...details }) {
  const person = { ...details, age: ageOf(birthYear) };
  if (person.bookedAt === null) return { ...person, isDoctorAway: false };
  const visit = {
    kind: person.bookedKind,
    doctorId: person.bookedDoctorId,
    departmentId: person.bookedDepartmentId,
    startsAt: person.bookedAt,
  };
  return { ...person, ...(await findWhoIsAway(getPool(), visit, now().getTime())) };
}

/** Gives a number to someone in this account, if the code at reception was scanned. */
export async function takeNumber({ accountId }, visit, request) {
  if (!hasFreshScan(request, now())) {
    throw new ApiError(403, 'scan_first', 'Scan the code at reception first.');
  }
  const family = await findFamily(getPool(), accountId, todayInNepal());
  if (!family.some(({ id }) => id === visit.patientId)) {
    throw new ApiError(404, 'not_found', 'We could not find this person.');
  }

  const time = now().getTime();
  return withTransaction(async (db) =>
    describeNumber(db, await checkIn(db, { ...visit, byReception: false }, time), time),
  );
}
