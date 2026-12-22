import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describePayments, placeAfterPaying } from '@/lib/services/counter/describePayments';
import { describePlace } from '@/lib/services/queue/describePlace';
import { describeVisit } from '@/lib/services/reception/describeVisit';

const TICKET = { reason: 'ticket', amount: 500, departmentName: 'Medicine' };
const LAB = { reason: 'lab', amount: null };
const MEDICINE = { reason: 'pharmacy', amount: null };

test('the payment window sees what to collect and where the patient goes', () => {
  assert.deepEqual(describePayments([TICKET]), {
    collectFor: 'Medicine ticket',
    short: 'Ticket',
    amount: 500,
    then: 'Then to the doctor',
  });
  assert.deepEqual(describePayments([LAB, MEDICINE]), {
    collectFor: 'Lab test and medicine',
    short: 'Lab test, Medicine',
    amount: null,
    then: 'Then to the lab',
  });
});

test('after paying, the doctor comes first, then the lab, then the pharmacy', () => {
  assert.equal(placeAfterPaying([LAB, TICKET]), 'clinic');
  assert.equal(placeAfterPaying([MEDICINE, LAB]), 'lab');
  assert.equal(placeAfterPaying([MEDICINE]), 'pharmacy');
});

test('a place is a desk, a room with a doctor, or the department while nobody is free', () => {
  assert.equal(
    describePlace({ kind: 'payment', stationName: 'Window 2', roomName: null }),
    'Window 2',
  );
  assert.equal(
    describePlace({ kind: 'clinic', stationName: 'Dr. Sharma', roomName: 'Room 2' }),
    'Room 2, Dr. Sharma',
  );
  assert.equal(describePlace({ kind: 'payment', stationName: null }), 'the payment windows');
  assert.equal(
    describePlace({ kind: 'clinic', stationName: null, departmentName: 'Eye' }),
    'the Eye waiting area',
  );
});

test('reception sees why someone comes and what is special', () => {
  const booking = { kind: 'booking', departmentName: 'Medicine', doctorName: 'Dr. Karki', age: 40 };
  assert.equal(describeVisit(booking), 'Medicine, booked');
  assert.equal(
    describeVisit({ ...booking, isLate: true }),
    'Medicine, booked. Late, so joins the walk-in line',
  );
  assert.equal(describeVisit({ ...booking, age: 67 }), 'Medicine, booked. Card not seen yet');
  assert.equal(
    describeVisit({ ...booking, age: 67, hasPriority: true }),
    'Medicine, booked. Seen sooner',
  );
  assert.equal(describeVisit({ ...booking, kind: 'follow_up' }), 'Dr. Karki, follow-up');
  assert.equal(
    describeVisit({ kind: 'walk_in', departmentName: 'Eye', ticketStatus: 'missed', age: 30 }),
    'Eye. Missed their turn',
  );
  assert.equal(describeVisit({ departmentName: null, age: 30 }), 'No visit today');
});
