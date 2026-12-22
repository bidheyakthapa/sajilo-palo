import { dateInNepal } from '@/lib/time/clock';
import { minutesBefore } from '@/db/seed/dates';
import { addPatient } from '@/db/seed/patients';
import { findByName, insertRow } from '@/db/seed/rows';
import { addStop, addTicket } from '@/db/seed/tickets';
import { addAfterDoctor } from '@/db/scenarios/afterDoctor';
import { MORE_PATIENTS } from '@/db/scenarios/busyDayPatients';
import { addFollowUpInLine, addWalkIn, callIfNeeded } from '@/db/scenarios/doctorLine';

const PARACETAMOL = { name: 'Paracetamol 500 mg' };
const CETIRIZINE = { name: 'Cetirizine 10 mg', times: 'night', days: 5 };
const OMEPRAZOLE = { name: 'Omeprazole 20 mg', times: 'morning', days: 7 };
const IBUPROFEN = { name: 'Ibuprofen 400 mg' };
const MOUTHWASH = { name: 'Mouthwash', times: 'morning night' };

const DENTAL = { department: 'Dental', doctor: 'Dr. Joshi' };
const CHILDREN = { department: 'Children', doctor: 'Dr. Gurung' };
const SKIN = { department: 'Skin', doctor: 'Dr. Shah' };
const EYE = { department: 'Eye', doctor: 'Dr. Lama' };

const WALK_INS = [
  { number: 8, patient: 'Kiran Poudel', doctor: 'Dr. Karki', arrived: 52, started: 7 },
  { number: 9, patient: 'Hari Shrestha', doctor: 'Dr. Sharma', arrived: 48, started: 6 },
  { number: 10, patient: 'Deepa Rijal', doctor: 'Dr. Thapa', arrived: 44, called: 1 },
  { number: 13, patient: 'Bimala Oli', doctor: 'Dr. Thapa', arrived: 24 },
  { number: 14, patient: 'Sita Rai', doctor: 'Dr. Sharma', arrived: 17 },
  { number: 15, patient: 'Gopal Neupane', doctor: 'Dr. Thapa', arrived: 12 },
  { number: 7, patient: 'Sabin Ale', ...DENTAL, arrived: 30, started: 4 },
  { number: 6, patient: 'Pooja Sunar', ...CHILDREN, arrived: 28, started: 5 },
  { number: 7, patient: 'Aarav Rai', ...CHILDREN, arrived: 16 },
];

const AFTER_DOCTOR = [
  { number: 6, patient: 'Ramesh Dahal', doctor: 'Dr. Sharma', seen: 8, tests: ['Urine'], at: 'Window 1' },
  { number: 4, patient: 'Gita Basnet', doctor: 'Dr. Sharma', seen: 26, tests: ['Blood culture'], at: 'Lab 1', called: 2 },
  { number: 2, patient: 'Manisha Bista', doctor: 'Dr. Karki', seen: 21, tests: ['Blood sugar'], at: 'Lab 1' },
  { number: 5, patient: 'Tenzin Sherpa', doctor: 'Dr. Thapa', seen: 15, tests: ['Urine'], at: 'Lab 1' },
  { number: 5, patient: 'Rojina Maharjan', ...DENTAL, seen: 18, medicines: [IBUPROFEN, MOUTHWASH], at: 'Pharmacy 1', called: 2 },
  { number: 1, patient: 'Sushil Rokaya', doctor: 'Dr. Thapa', seen: 14, medicines: [PARACETAMOL, OMEPRAZOLE], at: 'Pharmacy 1' },
  { number: 3, patient: 'Nirmala Giri', doctor: 'Dr. Karki', seen: 11, medicines: [CETIRIZINE], at: 'Pharmacy 1' },
  { number: 6, patient: 'Arjun Subedi', ...DENTAL, seen: 9, medicines: [PARACETAMOL, IBUPROFEN, MOUTHWASH], at: 'Pharmacy 1' },
  { number: 3, patient: 'Riya Chaudhary', ...CHILDREN, seen: 50, tests: ['Blood sugar'] },
  { number: 1, patient: 'Umesh Karn', ...SKIN, seen: 45, tests: ['Skin test'] },
  { number: 2, patient: 'Sharmila Bohara', ...EYE, seen: 40, tests: ['Urine'] },
];

const PAYING_FOR_TICKET = [
  { number: 8, patient: 'Bishnu Aryal', department: 'Dental', at: 'Window 1', arrived: 9, called: 1 },
  { number: 4, patient: 'Kabita Lohani', department: 'Skin', at: 'Window 1', arrived: 6 },
  { number: 3, patient: 'Yogesh Mahato', department: 'Eye', at: 'Window 2', arrived: 4, called: 1 },
];

/** The middle of a busy morning, close to the approved screens. */
export async function fillBusyDay(db, now) {
  for (const person of MORE_PATIENTS) await addPatient(db, dateInNepal(now), person);
  for (const person of WALK_INS) await addWalkIn(db, now, person);
  await addFollowUpInLine(db, now, {
    number: 12,
    patient: 'Suman Magar',
    doctor: 'Dr. Sharma',
    arrived: 34,
    due: 28,
  });
  await addSeniorInLine(db, now);
  await addBookedPatientInLine(db, now);
  for (const person of AFTER_DOCTOR) await addAfterDoctor(db, now, person);
  for (const person of PAYING_FOR_TICKET) await addPaying(db, now, person);
}

/** Laxmi's card has been seen, so she is sorted 20 minutes before she arrived. */
async function addSeniorInLine(db, now) {
  const arrivedAt = minutesBefore(now, 32);
  const patient = await findByName(db, 'patients', 'Laxmi KC');
  const receptionist = await findByName(db, 'staff', 'Sunita Adhikari');
  await insertRow(db, 'priorities', {
    patient_id: patient.id,
    kind: 'senior',
    verified_by: receptionist.id,
  });
  const ticket = await addTicket(db, {
    number: 11,
    patient: 'Laxmi KC',
    department: 'Medicine',
    visitDate: dateInNepal(now),
    arrivedAt,
  });
  await addStop(db, {
    ticketId: ticket.id,
    at: 'Dr. Sharma',
    joinedAt: arrivedAt,
    minutes: 10,
    sortTime: minutesBefore(arrivedAt, 20),
    hasHeadStart: true,
  });
}

/** Anita's appointment moves to 2 minutes from now, so that she is on time at any hour. */
async function addBookedPatientInLine(db, now) {
  const dueAt = minutesBefore(now, -2);
  const joinedAt = minutesBefore(now, 10);
  const patient = await findByName(db, 'patients', 'Anita Gurung');
  const { rows } = await db.query(
    `UPDATE appointments SET starts_at = $2, status = 'arrived' WHERE patient_id = $1 RETURNING id`,
    [patient.id, dueAt],
  );
  const ticket = await addTicket(db, {
    number: 16,
    patient: 'Anita Gurung',
    department: 'Medicine',
    visitDate: dateInNepal(now),
    arrivedAt: joinedAt,
    kind: 'booking',
    appointment_id: rows[0].id,
  });
  await addStop(db, { ticketId: ticket.id, at: 'Dr. Karki', joinedAt, minutes: 10, dueAt });
}

async function addPaying(db, now, person) {
  const { number, patient, department, at, arrived } = person;
  const joinedAt = minutesBefore(now, arrived);
  const ticket = await addTicket(db, {
    number,
    patient,
    department,
    visitDate: dateInNepal(now),
    arrivedAt: joinedAt,
    feeStatus: 'due',
  });
  const stopId = await addStop(db, { ticketId: ticket.id, at, joinedAt, minutes: 3 });
  await callIfNeeded(db, now, stopId, person);
}
