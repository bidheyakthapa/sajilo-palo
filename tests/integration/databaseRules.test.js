import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minutesBefore } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { addStop, addTicket, callStop } from '@/db/seed/tickets';
import { NOW, setUpTestDatabase, withRollback } from '@/tests/integration/testDatabase';

setUpTestDatabase('rules');

function checkIn(db, patient, details) {
  return addTicket(db, {
    patient,
    department: 'Medicine',
    visitDate: '2026-12-22',
    arrivedAt: NOW,
    ...details,
  });
}

function joinLine(db, ticket, at) {
  return addStop(db, { ticketId: ticket.id, at, joinedAt: NOW, minutes: 10 });
}

async function book(db, patient, status = 'booked') {
  return insertRow(db, 'appointments', {
    patient_id: (await findByName(db, 'patients', patient)).id,
    station_id: (await findByName(db, 'stations', 'Dr. Karki')).id,
    starts_at: minutesBefore(NOW, -60 * 24),
    kind: 'booking',
    status,
  });
}

test('a station cannot have two patients called or being seen', () =>
  withRollback(async (db) => {
    const sita = await joinLine(db, await checkIn(db, 'Sita Rai'), 'Dr. Sharma');
    const hari = await joinLine(db, await checkIn(db, 'Hari Shrestha'), 'Dr. Sharma');
    await callStop(db, sita, { calledAt: NOW, startedAt: NOW });
    await assert.rejects(callStop(db, hari, { calledAt: NOW }), {
      constraint: 'one_patient_at_a_station',
    });
  }));

test('a ticket cannot wait in two places', () =>
  withRollback(async (db) => {
    const ticket = await checkIn(db, 'Sita Rai');
    await joinLine(db, ticket, 'Dr. Sharma');
    await assert.rejects(joinLine(db, ticket, 'Lab 1'), {
      constraint: 'one_open_stop_for_a_ticket',
    });
  }));

test('a patient cannot have two active tickets in one department', () =>
  withRollback(async (db) => {
    await checkIn(db, 'Sita Rai');
    await assert.rejects(checkIn(db, 'Sita Rai'), {
      constraint: 'one_active_ticket_in_a_department',
    });
  }));

test('a ticket waiting for a slow report does not stop a new one', () =>
  withRollback(async (db) => {
    await checkIn(db, 'Gita Basnet', { status: 'waiting_report' });
    await checkIn(db, 'Gita Basnet');
  }));

test('a ticket fee must say which clinic it is for', () =>
  withRollback(async (db) => {
    const ticket = await checkIn(db, 'Hari Shrestha');
    const fee = { ticket_id: ticket.id, reason: 'ticket', amount: 500 };
    await insertRow(db, 'payments', { ...fee, department_id: ticket.department_id });
    await assert.rejects(insertRow(db, 'payments', fee), { table: 'payments' });
  }));

test('only a ticket fee can make later visits free', () =>
  withRollback(async (db) => {
    const ticket = await checkIn(db, 'Hari Shrestha');
    const labPayment = { ticket_id: ticket.id, reason: 'lab', covers_until: '2026-12-29' };
    await assert.rejects(insertRow(db, 'payments', labPayment), { table: 'payments' });
  }));

test('one appointment time cannot be given twice', () =>
  withRollback(async (db) => {
    await book(db, 'Sita Rai');
    await assert.rejects(book(db, 'Hari Shrestha'), {
      constraint: 'one_patient_for_an_appointment_time',
    });
  }));

test('a cancelled appointment time can be booked again', () =>
  withRollback(async (db) => {
    await book(db, 'Sita Rai', 'cancelled');
    await book(db, 'Hari Shrestha');
  }));

test('a number is given once a day in each department', () =>
  withRollback(async (db) => {
    await checkIn(db, 'Sita Rai', { number: 14 });
    await checkIn(db, 'Sita Rai', { number: 14, department: 'Dental' });
    await assert.rejects(checkIn(db, 'Hari Shrestha', { number: 14 }), {
      constraint: 'one_ticket_for_a_number',
    });
  }));
