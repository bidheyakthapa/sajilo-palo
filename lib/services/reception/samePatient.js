import { findSamePatientInLine } from '@/lib/repositories/patients';
import { askFirst } from '@/lib/services/admin/askFirst';
import { describeNumber } from '@/lib/services/checkIn/describeNumber';
import { ageOf } from '@/lib/time/age';

/**
 * Asks before a patient is added a second time, for example because the first
 * answer of the server was lost. Returns null when there is nothing to ask. Otherwise it returns
 * the question, and the `number` that this patient may have already, to print it.
 * Two people can be this alike, so a person must decide. Their answer is only for the number in
 * the question. If a newer one exists by then, they are asked again. Lock the clinic first.
 */
export async function askAboutSamePatient(db, person, agreedTo, time) {
  const found = await findSamePatientInLine(db, person);
  if (!found) return null;

  const { name, code } = found;
  const who = `${name}, ${ageOf(person.birthYear)}, already has number ${code}.`;
  const asked = askFirst([`${who} Print ${code}, or is this another person?`], agreedTo);
  if (!asked) return null;
  const number = await describeNumber(db, found, time);
  return { ...asked, number: { ...number, existedBefore: true } };
}
