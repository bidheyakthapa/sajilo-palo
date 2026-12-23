import { addDays, timeInNepal } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addPayment, addTicket } from '@/db/seed/tickets';

// `seen` is how many days ago they saw the doctor. `due` is how many days from now their report
// should be ready. All three have a phone.
const AT_HOME = [
  { patient: 'Nisha Karki', doctor: 'Dr. Sharma', seen: 6, due: -1 },
  { patient: 'Bikash Lama', doctor: 'Dr. Thapa', seen: 3, due: 2 },
  { patient: 'Ram Thapa', doctor: 'Dr. Sharma', seen: 5, due: 0, result: 'No bacteria found.' },
];

/** People who went home until their blood culture is ready: one late, one not due, one ready. */
export async function addSlowReports(db, today) {
  for (const person of AT_HOME) await addSlowReport(db, today, person);
}

/** Someone at home with a test that takes days. With a `result`, the report is ready. */
export async function addSlowReport(db, today, { patient, doctor, seen, due, result = null }) {
  const visitDate = addDays(today, -seen);
  const endedAt = timeInNepal(visitDate, '11:00');
  const ticket = await addTicket(db, {
    patient,
    department: 'Medicine',
    visitDate,
    arrivedAt: timeInNepal(visitDate, '10:30'),
    status: 'waiting_report',
  });
  const consultation = await addFinishedVisit(db, {
    ticketId: ticket.id,
    doctor,
    endedAt,
    minutes: 10,
    summary: 'Fever for many days. We need a test to find the cause.',
  });
  await addPayment(db, { ticketId: ticket.id, reason: 'lab', status: 'paid', at: endedAt });
  const test = await findByName(db, 'tests', 'Blood culture');
  const order = await insertRow(db, 'lab_orders', {
    consultation_id: consultation.id,
    test_id: test.id,
    status: result ? 'reported' : 'sampled',
    expected_on: addDays(today, due),
    reported_at: result && timeInNepal(today, '10:00'),
    result,
  });
  return { ticketId: ticket.id, consultationId: consultation.id, orderId: order.id };
}
