import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findByName, insertRow } from '@/db/seed/rows';
import { minutesBefore } from '@/db/seed/dates';
import { addStop, addTicket } from '@/db/seed/tickets';
import { joinPlayedLine } from '@/lib/algorithms/joinPlayedLine';
import { findStopById } from '@/lib/repositories/stopDetails';
import { joinDoctorAfterCheckIn } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { readEstimateInput } from '@/lib/services/queue/readEstimateInput';
import { NOW, setUpTestDatabase, withRollback } from '@/tests/integration/testDatabase';

/*
 * The waiting time plays the rest of the day with its own copy of "who joins which line". These
 * tests let the same patient join in a play and in the real hospital. If the real rules change,
 * they fail, and lib/algorithms/joinPlayedLine.js must follow.
 */
setUpTestDatabase('played_line');

const DOCTORS = `name IN ('Dr. Karki', 'Dr. Sharma', 'Dr. Thapa')`;
const LEAVE = `INSERT INTO leaves (station_id, from_date, to_date)
  SELECT id, '2026-12-22', '2026-12-22' FROM stations WHERE`;
const SHORT_DAY = `UPDATE schedules SET ends_at = '10:30' WHERE station_id IN
  (SELECT id FROM stations WHERE`;

const DAYS = {
  'everyone is here': [],
  'Dr. Karki has left': [`UPDATE stations SET status = 'closed' WHERE name = 'Dr. Karki'`],
  'Dr. Karki is on leave': [`${LEAVE} name = 'Dr. Karki'`],
  'Dr. Karki is past the end of the day': [`${SHORT_DAY} name = 'Dr. Karki')`],
  'only Dr. Karki is here': [
    `UPDATE stations SET status = 'closed' WHERE name IN ('Dr. Sharma', 'Dr. Thapa')`,
  ],
  'everyone has left': [`UPDATE stations SET status = 'closed' WHERE ${DOCTORS}`],
  'everyone is past the end of the day': [`${SHORT_DAY} ${DOCTORS})`],
};

/** Someone who has just checked in and still pays. They are booked with Dr. Karki, or a walk-in. */
async function addPaying(db, kind, minutesLate) {
  const patient = await findByName(db, 'patients', 'Hari Shrestha');
  const doctor = await findByName(db, 'stations', 'Dr. Karki');
  const appointment = kind === 'walk_in' ? null : await insertRow(db, 'appointments', {
    patient_id: patient.id, station_id: doctor.id, kind, status: 'arrived',
    starts_at: minutesBefore(NOW, minutesLate),
  });
  const { id: ticketId } = await addTicket(db, {
    patient: patient.name, department: 'Medicine', visitDate: '2026-12-22', arrivedAt: NOW,
    kind, appointment_id: appointment?.id, fee: 'due',
  });
  const stopId = await addStop(db, { ticketId, at: 'Window 1', joinedAt: NOW, minutes: 3 });
  return { ticketId, stopId };
}

/** Their place in a play, or null when they join no line. */
async function joinInPlay(db) {
  const { id } = await findByName(db, 'departments', 'Medicine');
  const { department } = await readEstimateInput(db, id, NOW.getTime());
  const [person] = department.paying;
  const doctors = department.stations;
  const day = { doctors, rules: department.rules };
  joinPlayedLine(day, { ...person, mayNeedLab: true, hasCheckedIn: true }, NOW.getTime());
  const doctor = doctors.find(({ waiting }) => waiting.length > 0);
  if (!doctor) return null;
  const { sortTime, dueAt, canMove } = doctor.waiting[0];
  return { doctorId: doctor.id, sortTime, dueAt, canMove };
}

async function joinForReal(db, { ticketId, stopId }) {
  await db.query(`UPDATE stops SET status = 'done', finished_at = joined_at WHERE id = $1`, [stopId]);
  const newStopId = await joinDoctorAfterCheckIn(db, ticketId, NOW.getTime());
  if (newStopId === null) return null;
  const stop = await findStopById(db, newStopId);
  return {
    doctorId: stop.stationId,
    sortTime: stop.sortTime.getTime(),
    dueAt: stop.dueAt?.getTime() ?? null,
    canMove: stop.canMove,
  };
}

for (const [name, changes] of Object.entries(DAYS)) {
  test(`when ${name}, a play and the real hospital give the same place`, async () => {
    for (const [kind, minutesLate] of [['walk_in', 0], ['booking', 0], ['booking', 11], ['follow_up', 0]]) {
      await withRollback(async (db) => {
        for (const change of changes) await db.query(change);
        const paying = await addPaying(db, kind, minutesLate);
        const played = await joinInPlay(db);
        const real = await joinForReal(db, paying);
        assert.deepEqual(played, real, `${kind}, ${minutesLate} minutes late`);
      });
    }
  });
}
