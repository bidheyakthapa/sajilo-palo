import { dateInNepal } from '@/lib/time/clock';
import { minutesBefore } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addPayment, addStop, addTicket } from '@/db/seed/tickets';
import { callIfNeeded } from '@/db/scenarios/doctorLine';

const MINUTES_AT = { payment: 3, lab: 5, pharmacy: 4 };

/**
 * Adds someone who has seen the doctor and needs a test or medicine.
 * `seen` is how many minutes ago the doctor finished. `at` is the desk where they wait now.
 * With no desk, the lab already has their sample and they are waiting for the report.
 */
export async function addAfterDoctor(db, now, person) {
  const { number, patient, department = 'Medicine', doctor, seen, at } = person;
  const endedAt = minutesBefore(now, seen);
  const arrivedAt = minutesBefore(endedAt, 30);
  const ticket = await addTicket(db, {
    number,
    patient,
    department,
    visitDate: dateInNepal(now),
    arrivedAt,
  });
  const consultation = await addFinishedVisit(db, {
    ticketId: ticket.id,
    doctor,
    endedAt,
    minutes: 10,
    summary: person.tests ? 'We need a test to find the cause.' : 'Take the medicine every day.',
  });
  await addOrders(db, now, consultation.id, person);

  const desk = at && (await findDesk(db, at));
  await addPayment(db, {
    ticketId: ticket.id,
    reason: person.tests ? 'lab' : 'pharmacy',
    status: desk?.kind === 'payment' ? 'due' : 'paid',
    amount: null,
    at: endedAt,
  });
  if (!desk) return;

  const minutes = MINUTES_AT[desk.kind];
  const stopId = await addStop(db, { ticketId: ticket.id, at, joinedAt: endedAt, minutes });
  await callIfNeeded(db, now, stopId, person);
}

async function addOrders(db, now, consultationId, { tests = [], medicines = [], at }) {
  for (const name of tests) {
    const test = await findByName(db, 'tests', name);
    await insertRow(db, 'lab_orders', {
      consultation_id: consultationId,
      test_id: test.id,
      status: at ? 'ordered' : 'sampled',
      expected_on: at ? null : dateInNepal(now),
    });
  }
  for (const { name, times = 'morning day night', days = 3 } of medicines) {
    const medicine = await findByName(db, 'medicines', name);
    await insertRow(db, 'prescriptions', {
      consultation_id: consultationId,
      medicine_id: medicine.id,
      morning: times.includes('morning'),
      day: times.includes('day'),
      night: times.includes('night'),
      days,
    });
  }
}

async function findDesk(db, name) {
  const { rows } = await db.query(
    `SELECT departments.kind FROM stations
     JOIN departments ON departments.id = stations.department_id
     WHERE stations.name = $1`,
    [name],
  );
  return rows[0];
}
