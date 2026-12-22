import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { findAccountId, insertAccount } from '@/lib/repositories/accounts';
import { insertAccountHolder } from '@/lib/repositories/patients';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { saveCard } from '@/lib/services/reception/cards';
import { birthYearOf } from '@/lib/time/age';
import { now } from '@/lib/time/clock';

/**
 * Adds a new patient and gives them a number. If no number can be given, nothing is saved.
 * With a phone they also get an account, so they can sign in later.
 */
export function addPatient({ staffId }, { phone, name, age, sex, departmentId, hasCard }) {
  const time = now().getTime();
  return withTransaction(async (db) => {
    const accountId = phone ? await addAccount(db, phone) : null;
    const birthYear = birthYearOf(age);
    const patientId = await insertAccountHolder(db, { accountId, name, birthYear, sex });
    if (hasCard) await saveCard(db, { patientId, birthYear, staffId });

    const visit = await checkIn(db, { patientId, departmentId, byReception: true }, time);
    return describeNumber(db, visit, time);
  });
}

async function addAccount(db, phone) {
  if (await findAccountId(db, phone)) {
    const message = 'This phone number is already here. Search for it on the left.';
    throw new ApiError(409, 'phone_in_use', message, { phone: message });
  }
  return insertAccount(db, phone);
}
