import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minutesBefore, timeInNepal } from '../../db/seed/dates.js';
import { findByName, insertRow } from '../../db/seed/rows.js';
import { readDepartmentLine } from '../../lib/repositories/departmentLine.js';
import { findDepartment, findDepartmentsByKind } from '../../lib/repositories/departments.js';
import { findStations } from '../../lib/repositories/stations.js';
import { insertStop, moveStop } from '../../lib/repositories/stops.js';
import { NOW, setUpTestDatabase, withRollback } from './testDatabase.js';

setUpTestDatabase('line', 'least-work');

async function readMedicine(db, now = NOW) {
  const { id } = await findByName(db, 'departments', 'Medicine');
  const line = await readDepartmentLine(db, id, now);
  const [karki, sharma, thapa, rana] = line.stations;
  return { ...line, karki, sharma, thapa, rana };
}

const minutesOf = (station) => station.waiting.map((patient) => patient.predictedMinutes);

test('departments are found by id and by kind', () =>
  withRollback(async (db) => {
    const [payment] = await findDepartmentsByKind(db, 'payment');
    assert.equal(payment.name, 'Payment');
    const medicine = await findDepartment(db, 1);
    assert.equal(medicine.ticketFee, 500);
    assert.equal(await findDepartment(db, 0), null);
  }));

test('the least-work scenario has the exact minutes from the plan', () =>
  withRollback(async (db) => {
    const { sharma, thapa } = await readMedicine(db);
    const started = (minutes) => minutesBefore(NOW, minutes).getTime();
    assert.deepEqual(sharma.currentPatient, { startedAt: started(6), predictedMinutes: 10 });
    assert.deepEqual(thapa.currentPatient, { startedAt: started(3), predictedMinutes: 10 });
    assert.deepEqual(minutesOf(sharma), [11, 6]);
    assert.deepEqual(minutesOf(thapa), [10, 10, 6]);
  }));

test('each station says who works today', () =>
  withRollback(async (db) => {
    const { karki, sharma, rana } = await readMedicine(db);
    assert.equal(karki.isOnBookingDuty, true);
    assert.equal(sharma.isOnBookingDuty, false);
    assert.equal(sharma.startsAt, timeInNepal('2026-12-22', '10:00').getTime());
    assert.equal(sharma.endsAt, timeInNepal('2026-12-22', '14:00').getTime());
    assert.equal(rana.isOnLeave, true);
    assert.equal(rana.worksToday, false);
    assert.equal(rana.startsAt, null);
  }));

test('the room comes from that day of the schedule', () =>
  withRollback(async (db) => {
    const sharmaOn = async (day) => (await findStations(db, 1, day))[1];
    assert.equal((await sharmaOn('2026-12-22')).roomName, 'Room 2');
    assert.equal((await sharmaOn('2026-12-23')).roomName, null);
  }));

test('desks work every day and are open only when someone sits there', () =>
  withRollback(async (db) => {
    const { id } = await findByName(db, 'departments', 'Payment');
    const { stations } = await readDepartmentLine(db, id, NOW);
    assert.deepEqual(stations.map((desk) => desk.isOpen), [true, true, false]);
    assert.ok(stations.every((desk) => desk.worksToday && desk.startsAt === null));
  }));

test('a visit starts with Start at a doctor, but with the call at a desk', () =>
  withRollback(async (db) => {
    await db.query(
      `UPDATE stops SET status = 'called', called_at = $1, started_at = NULL
       WHERE status = 'serving' OR station_id = (SELECT id FROM stations WHERE name = 'Window 2')`,
      [NOW],
    );
    const payment = await findByName(db, 'departments', 'Payment');
    const { stations } = await readDepartmentLine(db, payment.id, NOW);
    assert.equal(stations[1].currentPatient.startedAt, NOW.getTime());
    assert.equal((await readMedicine(db)).sharma.currentPatient.startedAt, null);
  }));

test('a break the doctor is on replaces the planned one', () =>
  withRollback(async (db) => {
    const { id } = await findByName(db, 'stations', 'Dr. Sharma');
    await insertRow(db, 'breaks', { station_id: id, label: 'Tea', starts_at: '11:30', minutes: 15 });
    await insertRow(db, 'breaks', { station_id: id, label: 'Lunch', starts_at: '13:00', minutes: 30 });
    const today = (clock) => timeInNepal('2026-12-22', clock);
    const between = (from, to) => ({ startsAt: today(from).getTime(), endsAt: today(to).getTime() });
    const breaksAt = async (clock) => (await readMedicine(db, today(clock))).sharma.breaks;

    assert.deepEqual(await breaksAt('11:35'), [between('11:30', '11:45'), between('13:00', '13:30')]);
    assert.deepEqual(await breaksAt('12:00'), [between('13:00', '13:30')]);

    await db.query(`UPDATE stations SET status = 'break', status_until = $2 WHERE id = $1`, [
      id,
      today('11:50'),
    ]);
    assert.deepEqual(await breaksAt('11:35'), [between('11:35', '11:50'), between('13:00', '13:30')]);
  }));

test('someone with no station is listed apart until a station takes them', () =>
  withRollback(async (db) => {
    const { id: ticketId } = await insertRow(db, 'tickets', {
      patient_id: (await findByName(db, 'patients', 'Ram Thapa')).id,
      department_id: 1, visit_date: '2026-12-22', number: 99, code: 'M99', kind: 'walk_in',
      checked_in_at: NOW, fee_status: 'paid',
    });
    const stopId = await insertStop(db, {
      ticketId, departmentId: 1, stationId: null, joinedAt: NOW, sortTime: NOW.getTime(),
      dueAt: null, hasHeadStart: false, canMove: false, predictedMinutes: 8.5,
    });

    const before = await readMedicine(db);
    assert.deepEqual(before.withoutStation, [
      { id: stopId, sortTime: NOW.getTime(), dueAt: null, predictedMinutes: 8.5, canMove: true },
    ]);

    assert.equal(await moveStop(db, stopId, before.karki.id), true);
    const after = await readMedicine(db);
    assert.equal(after.withoutStation.length, 0);
    assert.equal(after.karki.waiting[0].id, stopId);
  }));
