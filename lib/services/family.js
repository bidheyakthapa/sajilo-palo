import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findFamilyNow, insertFamilyMember } from '@/lib/repositories/family';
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

/** Adds someone to the account. For an adult, it saves when the account holder said they agree. */
export async function addFamilyMember({ accountId }, { name, age, sex, relation }) {
  const agreedAt = age >= ADULT_AGE ? now() : null;
  const person = { accountId, name, birthYear: birthYearOf(age), sex, relation, agreedAt };
  await insertFamilyMember(getPool(), person);
}
