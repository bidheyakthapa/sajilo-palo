import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseStation, minutesUntilTurn } from '../../../lib/algorithms/leastWork.js';
import { at, makePatient, makeStation } from './helpers.js';

const now = at('10:41');
const sita = makePatient({ id: 99, sortTime: now });

function makeLine(...minutes) {
  return minutes.map((predictedMinutes, index) => makePatient({ id: index + 1, predictedMinutes }));
}

test('Sita gets Dr. Sharma, with 21 minutes of work against 33', () => {
  const sharma = makeStation({
    id: 1,
    currentPatient: { startedAt: at('10:35'), predictedMinutes: 10 },
    waiting: makeLine(11, 6),
  });
  const thapa = makeStation({
    id: 2,
    currentPatient: { startedAt: at('10:38'), predictedMinutes: 10 },
    waiting: makeLine(10, 10, 6),
  });

  assert.equal(minutesUntilTurn(sita, sharma, now), 21);
  assert.equal(minutesUntilTurn(sita, thapa, now), 33);
  assert.equal(chooseStation(sita, [thapa, sharma], now), sharma);
});

test('four short visits are less work than three long ones', () => {
  const threeNew = makeStation({ id: 1, waiting: makeLine(10, 10, 10) });
  const fourFollowUps = makeStation({ id: 2, waiting: makeLine(6, 6, 6, 6) });
  assert.equal(chooseStation(sita, [threeNew, fourFollowUps], now), fourFollowUps);
});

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

test('when everyone is on a break, the shorter wait wins', () => {
  const lunch = makeStation({ id: 1, breaks: [{ startsAt: at('10:30'), endsAt: at('11:11') }] });
  const tea = makeStation({ id: 2, breaks: [{ startsAt: at('10:40'), endsAt: at('10:51') }] });

  assert.equal(minutesUntilTurn(sita, tea, now), 10);
  assert.equal(chooseStation(sita, [lunch, tea], now), tea);
});

test('a break that should already be over adds nothing', () => {
  const station = makeStation({ breaks: [{ startsAt: at('10:20'), endsAt: at('10:30') }] });
  assert.equal(minutesUntilTurn(sita, station, now), 0);
});

test('a doctor who starts later counts the minutes until they start', () => {
  const startsLater = makeStation({ id: 1, startsAt: at('11:00'), waiting: makeLine(10) });
  const busy = makeStation({ id: 2, waiting: makeLine(20) });

  assert.equal(minutesUntilTurn(sita, startsLater, now), 29);
  assert.equal(chooseStation(sita, [startsLater, busy], now), busy);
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

test('equal work goes to the station with fewer people waiting', () => {
  const twoPeople = makeStation({ id: 1, waiting: makeLine(5, 5) });
  const onePerson = makeStation({ id: 2, waiting: makeLine(10) });
  assert.equal(chooseStation(sita, [twoPeople, onePerson], now), onePerson);
});

test('if that is equal too, the lower id wins', () => {
  const second = makeStation({ id: 2 });
  const tenth = makeStation({ id: 10 });
  assert.equal(chooseStation(sita, [tenth, second], now), second);
});

test('with a single doctor, that doctor is chosen even on booking duty', () => {
  const onlyDoctor = makeStation({ isOnBookingDuty: true, waiting: makeLine(10, 10, 10) });
  assert.equal(chooseStation(sita, [onlyDoctor], now), onlyDoctor);
});

test('walk-ins skip doctors who are closed, off today, on leave or on booking duty', () => {
  const working = makeStation({ id: 5, waiting: makeLine(30) });
  const stations = [
    makeStation({ id: 1, isOpen: false }),
    makeStation({ id: 2, worksToday: false }),
    makeStation({ id: 3, isOnLeave: true }),
    makeStation({ id: 4, isOnBookingDuty: true }),
    working,
  ];
  assert.equal(chooseStation(sita, stations, now), working);
});

test('the booking doctor takes walk-ins when the others are away', () => {
  const booking = makeStation({ id: 1, isOnBookingDuty: true });
  const onLeave = makeStation({ id: 2, isOnLeave: true });
  assert.equal(chooseStation(sita, [booking, onLeave], now), booking);
});

test('the booking doctor takes walk-ins until another doctor has started', () => {
  const booking = makeStation({ id: 1, isOnBookingDuty: true });
  const startsLater = makeStation({ id: 2, startsAt: at('14:00') });
  const hasStarted = makeStation({ id: 2, startsAt: at('10:00'), waiting: makeLine(30) });

  assert.equal(chooseStation(sita, [booking, startsLater], now), booking);
  assert.equal(chooseStation(sita, [booking, hasStarted], now), hasStarted);
});

test('a doctor who could not finish in time is left out', () => {
  const endsSoon = makeStation({ id: 1, endsAt: at('10:50') });
  const endsLater = makeStation({ id: 2, endsAt: at('17:00'), waiting: makeLine(20) });
  assert.equal(chooseStation(sita, [endsSoon, endsLater], now), endsLater);
});

test('the booking doctor helps when the others could not finish in time', () => {
  const booking = makeStation({ id: 1, isOnBookingDuty: true, endsAt: at('17:00') });
  const endsSoon = makeStation({ id: 2, endsAt: at('10:50') });
  assert.equal(chooseStation(sita, [booking, endsSoon], now), booking);
});

test('reception can still add someone when nobody could finish in time', () => {
  const busy = makeStation({ id: 1, endsAt: at('10:50'), waiting: makeLine(10) });
  const free = makeStation({ id: 2, endsAt: at('10:50') });

  assert.equal(chooseStation(sita, [busy, free], now), null);
  assert.equal(chooseStation(sita, [busy, free], now, { canRunLate: true }), free);
});

test('reception still gets a doctor who has time, if there is one', () => {
  const endsSoon = makeStation({ id: 1, endsAt: at('10:50') });
  const endsLater = makeStation({ id: 2, endsAt: at('17:00'), waiting: makeLine(20) });
  assert.equal(chooseStation(sita, [endsSoon, endsLater], now, { canRunLate: true }), endsLater);
});

test('nobody is chosen when no station can take the patient', () => {
  assert.equal(chooseStation(sita, [], now), null);
  assert.equal(chooseStation(sita, [makeStation({ isOpen: false })], now), null);
});

test('choosing a station does not change the line or the breaks', () => {
  const station = makeStation({
    waiting: makeLine(10, 10),
    breaks: [{ startsAt: at('10:45'), endsAt: at('10:50') }],
  });
  const before = structuredClone(station);
  chooseStation(sita, [station], now);
  assert.deepEqual(station, before);
});
