import { ApiError } from '@/lib/api/ApiError';
import { withTransaction } from '@/lib/db/transaction';
import { insertAccount } from '@/lib/repositories/accounts';
import { insertAccountHolder } from '@/lib/repositories/patients';
import { checkIn } from '@/lib/services/checkIn/checkIn';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { lockClinic } from '@/lib/services/checkIn/lockClinic';
import { saveCard } from '@/lib/services/reception/cards';
import { askAboutSamePatient } from '@/lib/services/reception/samePatient';
import { birthYearOf } from '@/lib/time/age';
import { now } from '@/lib/time/clock';

/**
 * Adds a new patient and gives them a number. If no number can be given, nothing is saved.
 * With a phone they also get an account, so they can sign in later. A phone can only be added
 * once. Without one, the same patient could get two numbers, so the clerk may be asked first.
 * Then the answer has a `question`, and `agreedTo` is that text when it is another person.
 */
export function addPatient({ staffId }, input) {
  const { phone, name, age, sex, departmentId, hasCard, agreedTo } = input;
  const time = now().getTime();
  const birthYear = birthYearOf(age);
  return withTransaction(async (db) => {
    if (!phone) {
      // The lock first. If two presses come at once, the second one then finds the first patient.
      await lockClinic(db, departmentId);
      const asked = await askAboutSamePatient(db, { name, birthYear, sex }, agreedTo, time);
      if (asked) return asked;
    }
    const accountId = phone ? await addAccount(db, phone) : null;
    const patientId = await insertAccountHolder(db, { accountId, name, birthYear, sex });
    if (hasCard) await saveCard(db, { patientId, birthYear, staffId });

    const visit = await checkIn(db, { patientId, departmentId, byReception: true }, time);
    return describeNumber(db, visit, time);
  });
}

async function addAccount(db, phone) {
  const accountId = await insertAccount(db, phone);
  if (accountId !== null) return accountId;
  const message = 'This phone number is already here. Search for it on the left.';
  throw new ApiError(409, 'phone_in_use', message, { phone: message });
}
