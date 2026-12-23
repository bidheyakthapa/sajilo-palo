import assert from 'node:assert/strict';
import { test } from 'node:test';
import { STARTING_FACTS } from '@/lib/algorithms/rules';
import { getPool } from '@/lib/db/pool';
import { readPastFacts } from '@/lib/services/queue/readPastFacts';
import { minutesBefore, timeInNepal } from '@/db/seed/dates';
import { findByName, insertRow } from '@/db/seed/rows';
import { addFinishedVisit, addStop, addTicket } from '@/db/seed/tickets';
import { NOW, setUpTestDatabase, withRollback } from '@/tests/integration/testDatabase';

setUpTestDatabase('past_facts');

const DAYS = ['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'];
const LISTS = ['paymentMinutes', 'labMinutes', 'walkingMinutes', 'minutesAfterAppointment'];

async function read(db, department = 'Medicine') {
  return readPastFacts(db, (await findByName(db, 'departments', department)).id, NOW.getTime());
}

/** One whole visit on an earlier day: 4 minutes to pay, 2 to walk, 13 of 10 with the doctor. */
async function addPastVisit(db, date, { isBackFromLab, hasMissed }) {
  const arrivedAt = timeInNepal(date, '10:30');
  const after = (minutes) => minutesBefore(arrivedAt, -minutes);
  const visit = { patient: 'Hari Shrestha', department: 'Medicine', visitDate: date };
  const { id: ticketId } = await addTicket(db, { ...visit, arrivedAt, status: 'done' });

  const paid = await addStop(db, { ticketId, at: 'Window 1', joinedAt: arrivedAt, minutes: 3 });
  await finish(db, paid, { calledAt: after(2), finishedAt: after(4) });
  const seen = await addStop(db, { ticketId, at: 'Dr. Sharma', joinedAt: after(4), minutes: 10 });
  await finish(db, seen, { calledAt: after(18), startedAt: after(20), finishedAt: after(33) });
  if (hasMissed) await db.query('UPDATE stops SET misses = 1 WHERE id = $1', [seen]);
  if (!isBackFromLab) return;
  const back = await addStop(db, { ticketId, at: 'Dr. Sharma', joinedAt: after(73), minutes: 6 });
  await finish(db, back, { calledAt: after(75), startedAt: after(77), finishedAt: after(83) });
}

function finish(db, stopId, { calledAt, startedAt = null, finishedAt }) {
  return db.query(
    `UPDATE stops SET status = 'done', called_at = $2, started_at = $3, finished_at = $4
     WHERE id = $1`,
    [stopId, calledAt, startedAt, finishedAt],
  );
}

test('with almost no past, every fact has its starting value and no list is empty', async () => {
  for (const department of ['Medicine', 'Skin']) {
    const facts = await read(getPool(), department);
    for (const name of LISTS) assert.deepEqual(facts[name], STARTING_FACTS[name]);
    assert.ok(LISTS.every((name) => facts[name].length > 0));
    assert.equal(facts.missedCallShare, STARTING_FACTS.missedCallShare);
    assert.equal(facts.labShare, STARTING_FACTS.labShare);
    assert.deepEqual(facts.walkIns, []);
  }
});

test('with enough past visits, the facts are what really happened', () =>
  withRollback(async (db) => {
    // 25 visits: 5 a day. One a day comes back from the lab, and one a day misses a call.
    for (const date of DAYS) {
      for (let number = 0; number < 5; number += 1) {
        await addPastVisit(db, date, { isBackFromLab: number === 0, hasMissed: number === 1 });
      }
    }
    const facts = await read(db);
    assert.ok(facts.paymentMinutes.every((minutes) => minutes === 4));
    assert.ok(facts.walkingMinutes.every((minutes) => minutes === 2));
    assert.equal(facts.visitRatios.filter((ratio) => ratio === 1.3).length, 25);
    assert.equal(facts.missedCallShare, 5 / (30 + (await countSeeded(db))));
    assert.equal(facts.labShare, 5 / (25 + (await countSeeded(db))));

    // Only 5 lab returns are too few to learn from.
    assert.deepEqual(facts.labMinutes, STARTING_FACTS.labMinutes);
    // 5 walk-ins a day, all between 10:00 and 11:00.
    const [hour] = facts.walkIns.filter(({ startsAt }) => startsAt === timeInNepal('2026-12-22', '10:00').getTime());
    assert.ok(hour.perHour >= 4 && hour.perHour <= 5.5, `${hour.perHour} an hour`);
  }));

/** The made-up data has a few finished visits of its own. */
async function countSeeded(db) {
  const { rows } = await db.query(
    `SELECT count(*)::integer AS count FROM stops JOIN tickets ON tickets.id = ticket_id
     JOIN patients ON patients.id = patient_id
     WHERE stops.status = 'done' AND patients.name <> 'Hari Shrestha' AND started_at IS NOT NULL`,
  );
  return rows[0].count;
}

test('payment and lab times that are far too long do not count', () =>
  withRollback(async (db) => {
    for (const date of DAYS) {
      for (let number = 0; number < 5; number += 1) await addPastVisit(db, date, { isBackFromLab: true });
    }
    const usual = await read(db);
    assert.ok(usual.labMinutes.length === 25 && usual.labMinutes.every((minutes) => minutes === 40));
    // One clerk forgot to press Paid for two hours, and one report took until the evening.
    await db.query(
      `UPDATE stops SET finished_at = joined_at + interval '2 hours'
       WHERE id = (SELECT min(stops.id) FROM stops JOIN stations ON stations.id = station_id
         WHERE stations.name = 'Window 1')`,
    );
    await db.query(
      `UPDATE stops SET joined_at = joined_at + interval '6 hours'
       WHERE id = (SELECT max(stops.id) FROM stops JOIN stations ON stations.id = station_id
         WHERE stations.name = 'Dr. Sharma')`,
    );
    const facts = await read(db);
    assert.deepEqual([facts.paymentMinutes.length, facts.labMinutes.length], [24, 24]);
  }));

test('today does not count, because it is not over', () =>
  withRollback(async (db) => {
    const before = await read(db);
    for (let number = 0; number < 25; number += 1) {
      const visit = { patient: 'Hari Shrestha', department: 'Medicine', visitDate: '2026-12-22' };
      const ticket = await addTicket(db, { ...visit, arrivedAt: NOW, status: 'done' });
      const past = { doctor: 'Dr. Sharma', endedAt: NOW, minutes: 20, summary: '' };
      await addFinishedVisit(db, { ticketId: ticket.id, ...past });
    }
    assert.deepEqual(await read(db), before);
  }));

test('a patient who never came for an appointment counts as infinitely late', () =>
  withRollback(async (db) => {
    const patient = await findByName(db, 'patients', 'Hari Shrestha');
    const doctor = await findByName(db, 'stations', 'Dr. Karki');
    for (let number = 0; number < 20; number += 1) {
      await insertRow(db, 'appointments', {
        patient_id: patient.id,
        station_id: doctor.id,
        starts_at: minutesBefore(timeInNepal('2026-12-20', '15:00'), number * 15),
        kind: 'booking',
        status: 'missed',
      });
    }
    const { minutesAfterAppointment } = await read(db);
    assert.ok(minutesAfterAppointment.length >= 20);
    assert.equal(minutesAfterAppointment.filter((minutes) => minutes === Infinity).length, 20);
  }));
