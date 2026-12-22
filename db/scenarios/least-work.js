import { dateInNepal } from '@/lib/time/clock';
import { addPatient } from '@/db/seed/patients';
import { addStop, addTicket } from '@/db/seed/tickets';
import { addFollowUpInLine, addWalkIn } from '@/db/scenarios/doctorLine';

const MORE_PATIENTS = [
  { name: 'Kiran Poudel', age: 41, sex: 'male' },
  { name: 'Deepa Rijal', age: 37, sex: 'female' },
  { name: 'Bimala Oli', age: 48, sex: 'female' },
];

// Dr. Sharma: 10 - 6 = 4 minutes left, then 11 and 6. That is 21.
// Dr. Thapa: 10 - 3 = 7 minutes left, then 10, 10 and 6. That is 33.
const WALK_INS = [
  { patient: 'Hari Shrestha', doctor: 'Dr. Sharma', arrived: 45, minutes: 10, started: 6 },
  { patient: 'Gita Basnet', doctor: 'Dr. Thapa', arrived: 42, minutes: 10, started: 3 },
  { patient: 'Kiran Poudel', doctor: 'Dr. Sharma', arrived: 35, minutes: 11 },
  { patient: 'Deepa Rijal', doctor: 'Dr. Thapa', arrived: 32, minutes: 10 },
  { patient: 'Bimala Oli', doctor: 'Dr. Thapa', arrived: 28, minutes: 10 },
];
const FOLLOW_UPS = [
  { patient: 'Suman Magar', doctor: 'Dr. Sharma', arrived: 25, due: 11, minutes: 6 },
  { patient: 'Rojina Maharjan', doctor: 'Dr. Thapa', arrived: 22, due: 9, minutes: 6 },
];

/**
 * The example in section 6.2 of the plan. Sita has just checked in and is at the
 * payment window. When she pays, she should get Dr. Sharma.
 */
export async function fillLeastWork(db, now) {
  // A tea break in the next half hour would change the exact minutes.
  await db.query('DELETE FROM breaks');

  for (const person of MORE_PATIENTS) await addPatient(db, dateInNepal(now), person);
  for (const person of WALK_INS) await addWalkIn(db, now, person);
  for (const person of FOLLOW_UPS) await addFollowUpInLine(db, now, person);

  const sita = await addTicket(db, {
    patient: 'Sita Rai',
    department: 'Medicine',
    visitDate: dateInNepal(now),
    arrivedAt: now,
    feeStatus: 'due',
  });
  await addStop(db, { ticketId: sita.id, at: 'Window 2', joinedAt: now, minutes: 3 });
}
