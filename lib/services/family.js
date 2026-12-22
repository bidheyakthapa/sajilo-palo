import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/transaction';
import { firstName } from '@/lib/firstName';
import { lockAccount } from '@/lib/repositories/accounts';
import { findFamilyNow, findNamesByBirthYear, insertFamilyMember } from '@/lib/repositories/family';
import { ageOf, birthYearOf } from '@/lib/time/age';
import { now, todayInNepal } from '@/lib/time/clock';
import { ADULT_AGE } from '@/lib/validation/family';

/** The people in an account, with the numbers they have now. */
export async function listFamily({ accountId }) {
  const people = await findFamilyNow(getPool(), { accountId, today: todayInNepal() });
  return people.map(({ birthYear, ...person }) => ({
    ...person,
    name: firstName(person.name),
    age: ageOf(birthYear),
  }));
}

/**
 * Adds someone to the account, but not the same person twice. For an adult, it saves when the
 * account holder said they agree.
 */
export async function addFamilyMember({ accountId }, { name, age, sex, relation }) {
  const birthYear = birthYearOf(age);
  const agreedAt = age >= ADULT_AGE ? now() : null;
  await withTransaction(async (db) => {
    await lockAccount(db, accountId);
    const names = await findNamesByBirthYear(db, { accountId, birthYear });
    if (names.some((other) => isSameName(other, name))) {
      const message = `${firstName(name)} is already in your family.`;
      throw new ApiError(409, 'already_added', message, { name: message });
    }
    await insertFamilyMember(db, { accountId, name, birthYear, sex, relation, agreedAt });
  });
}

/** The form has cleaned the spaces of a new name, but an older one may come from elsewhere. */
function isSameName(one, other) {
  const [first, second] = [one, other].map((name) => name.trim().replace(/\s+/g, ' ').toLowerCase());
  return first === second;
}
