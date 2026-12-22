import { findByName, insertRow } from '@/db/seed/rows';
import { dateInNepal } from '@/lib/time/clock';

const FAMILIES = [
  {
    phone: '9800000001',
    people: [
      { name: 'Sita Rai', age: 34, sex: 'female' },
      { name: 'Aarav Rai', age: 6, sex: 'male', relation: 'son' },
      { name: 'Mohan Rai', age: 68, sex: 'male', relation: 'father', hasAgreed: true, isSenior: true },
    ],
  },
  { phone: '9800000002', people: [{ name: 'Hari Shrestha', age: 45, sex: 'male' }] },
  { phone: '9800000003', people: [{ name: 'Gita Basnet', age: 56, sex: 'female' }] },
  { phone: '9800000004', people: [{ name: 'Laxmi KC', age: 71, sex: 'female' }] },
  { phone: '9800000005', people: [{ name: 'Rojina Maharjan', age: 26, sex: 'female' }] },
  { phone: '9800000006', people: [{ name: 'Bikash Lama', age: 40, sex: 'male' }] },
  { phone: '9800000007', people: [{ name: 'Anita Gurung', age: 29, sex: 'female' }] },
  { phone: '9800000008', people: [{ name: 'Ram Thapa', age: 67, sex: 'male' }] },
  { phone: '9800000009', people: [{ name: 'Maya Tamang', age: 51, sex: 'female' }] },
  { phone: '9800000010', people: [{ name: 'Nisha Karki', age: 33, sex: 'female' }] },
  { phone: '9800000011', people: [{ name: 'Suman Magar', age: 38, sex: 'male' }] },
];

/** Adds the accounts and the people in them. */
export async function seedPatients(db, now) {
  const today = dateInNepal(now);
  for (const { phone, people } of FAMILIES) {
    const account = await insertRow(db, 'accounts', { phone });
    for (const person of people) {
      const agreedAt = person.hasAgreed ? now : null;
      const patient = await addPatient(db, today, { ...person, agreedAt }, account.id);
      if (person.isSenior) await addSeniorCard(db, patient.id);
    }
  }
}

/** Reception has seen this person's senior citizen card. */
export async function addSeniorCard(db, patientId) {
  const receptionist = await findByName(db, 'staff', 'Sunita Adhikari');
  await insertRow(db, 'priorities', {
    patient_id: patientId,
    kind: 'senior',
    verified_by: receptionist.id,
  });
}

/** Someone with no phone has no account. */
export async function addPatient(db, today, person, accountId) {
  const { name, age, sex, relation = 'self', agreedAt = null } = person;
  const birthYear = Number(today.slice(0, 4)) - age;
  return insertRow(db, 'patients', {
    account_id: accountId,
    name,
    birth_year: birthYear,
    sex,
    relation,
    agreed_at: agreedAt,
  });
}
