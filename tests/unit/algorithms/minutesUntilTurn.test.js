import assert from 'node:assert/strict';
import { test } from 'node:test';
import { minutesUntilTurn } from '../../../lib/algorithms/leastWork.js';
import { at, makeLine, makePatient, makeStation } from './helpers.js';

const now = at('10:41');
const sita = makePatient({ id: 99, sortTime: now });

test('an empty station means no waiting', () => {
  assert.equal(minutesUntilTurn(sita, makeStation(), now), 0);
});

test('a visit that runs over still counts as 2 minutes', () => {
  const station = makeStation({ currentPatient: { startedAt: at('10:00'), predictedMinutes: 10 } });
  assert.equal(minutesUntilTurn(sita, station, now), 2);
});

test('a patient who was called but has not started counts in full', () => {
  const station = makeStation({ currentPatient: { startedAt: null, predictedMinutes: 10 } });
  assert.equal(minutesUntilTurn(sita, station, now), 10);
});

test('a priority patient counts only the people ahead of them', () => {
  const ahead = makePatient({ id: 1, sortTime: at('10:15'), predictedMinutes: 7 });
  const behind = makePatient({ id: 2, sortTime: at('10:30'), predictedMinutes: 9 });
  const senior = makePatient({ id: 3, sortTime: at('10:21') });
  assert.equal(minutesUntilTurn(senior, makeStation({ waiting: [ahead, behind] }), now), 7);
});

test('an appointment counts only if it is due before the patient’s turn', () => {
  const appointment = makePatient({ id: 9, sortTime: at('11:00'), dueAt: at('11:00'), predictedMinutes: 6 });
  const shortLine = makeStation({ waiting: [...makeLine(10), appointment] });
  const longLine = makeStation({ waiting: [...makeLine(10, 10), appointment] });

  assert.equal(minutesUntilTurn(sita, shortLine, now), 10);
  assert.equal(minutesUntilTurn(sita, longLine, now), 26);
});

test('a break counts only if it starts before the patient’s turn', () => {
  const tea = { startsAt: at('11:00'), endsAt: at('11:15') };
  assert.equal(minutesUntilTurn(sita, makeStation({ waiting: makeLine(10), breaks: [tea] }), now), 10);
  assert.equal(minutesUntilTurn(sita, makeStation({ waiting: makeLine(10, 10), breaks: [tea] }), now), 35);
});

test('breaks that overlap are not added twice', () => {
  const tea = { startsAt: at('10:40'), endsAt: at('10:55') };
  const meeting = { startsAt: at('10:50'), endsAt: at('11:05') };
  const shortCall = { startsAt: at('10:45'), endsAt: at('10:50') };

  assert.equal(minutesUntilTurn(sita, makeStation({ breaks: [tea, meeting] }), now), 24);
  assert.equal(minutesUntilTurn(sita, makeStation({ breaks: [tea, shortCall] }), now), 14);
});

test('an appointment that becomes due during a break is counted too', () => {
  const appointment = makePatient({ id: 9, sortTime: at('11:00'), dueAt: at('11:00'), predictedMinutes: 6 });
  const station = makeStation({
    waiting: [...makeLine(10), appointment],
    breaks: [{ startsAt: at('10:50'), endsAt: at('11:05') }],
  });
  assert.equal(minutesUntilTurn(sita, station, now), 31);
});

test('a break that should already be over adds nothing', () => {
  const station = makeStation({ breaks: [{ startsAt: at('10:20'), endsAt: at('10:30') }] });
  assert.equal(minutesUntilTurn(sita, station, now), 0);
});

test('a doctor who has already started has no extra minutes', () => {
  assert.equal(minutesUntilTurn(sita, makeStation({ startsAt: at('10:00') }), now), 0);
});

test('a doctor who begins early does not count the start time', () => {
  const station = makeStation({
    startsAt: at('11:00'),
    currentPatient: { startedAt: at('10:38'), predictedMinutes: 10 },
  });
  assert.equal(minutesUntilTurn(sita, station, now), 7);
});

test('a break that ends before the doctor starts adds nothing', () => {
  const station = makeStation({
    startsAt: at('11:00'),
    breaks: [{ startsAt: at('10:45'), endsAt: at('10:55') }],
  });
  assert.equal(minutesUntilTurn(sita, station, now), 19);
});
