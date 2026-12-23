import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeSteps } from '@/lib/services/tickets/describeSteps';

const REPORT = {
  doctorName: 'Dr. Sharma',
  roomName: 'Room 2',
  location: 'First floor',
  isReady: false,
  takesDays: false,
  tests: [{ name: 'Blood count' }],
};
const WINDOW = {
  kind: 'payment',
  name: 'Window 1',
  location: 'Next to the main door',
  hasStation: true,
  isCalled: false,
  waitMinutes: 2.4,
};

const LOCATIONS = { lab: 'Next to the stairs', pharmacy: 'Opposite the main door' };

function describe({ place, report = null, mustPayFor = [], hasPaidMedicine = false }) {
  return describeSteps({ place, report, mustPayFor, hasPaidMedicine, locations: LOCATIONS });
}

const kindsOf = ({ steps }) => steps.map(({ kind }) => kind);

test('a test means: pay, lab, back to the doctor', () => {
  const answer = describe({ place: WINDOW, report: REPORT, mustPayFor: ['lab'] });
  assert.deepEqual([answer.title, answer.text], ['You need a test', 'Blood count']);
  assert.deepEqual(kindsOf(answer), ['payment', 'lab', 'doctor']);
  assert.deepEqual(answer.steps[0], {
    kind: 'payment',
    title: 'Pay at Window 1',
    location: 'Next to the main door',
    detail: 'Go now. About 3 minutes',
  });
});

test('every place to go to today says how to get there', () => {
  const locationsOf = (answer) => answer.steps.map(({ location }) => location);
  const mustPayFor = ['lab', 'pharmacy'];
  assert.deepEqual(locationsOf(describe({ place: WINDOW, report: REPORT, mustPayFor })), [
    'Next to the main door',
    'Next to the stairs',
    'Opposite the main door',
    'First floor',
  ]);
  const report = { ...REPORT, takesDays: true };
  assert.equal(locationsOf(describe({ place: WINDOW, report })).at(-1), undefined);
});

test('a day that the patient chose shows no way there, because they do not go today', () => {
  const comesBackAt = '2026-12-29T11:00:00+05:45';
  const nextVisit = { doctorName: 'Dr. Sharma', isOtherDoctor: false };
  const report = { ...REPORT, isReady: true, comesBackAt, nextVisit };
  const answer = describe({ place: WINDOW, report, mustPayFor: ['pharmacy'] });
  assert.deepEqual(answer.steps.at(-1), {
    kind: 'doctor',
    title: 'Back to Dr. Sharma',
    detail: 'Tuesday 29 December, 11:00',
  });
});

test('a day with another doctor names that one, and does not say "back"', () => {
  const comesBackAt = '2026-12-23T10:15:00+05:45';
  const nextVisit = { doctorName: 'Dr. Karki', isOtherDoctor: true };
  const report = { ...REPORT, isReady: true, comesBackAt, nextVisit };
  const answer = describe({ place: WINDOW, report, mustPayFor: ['pharmacy'] });
  assert.equal(answer.steps.at(-1).title, 'See Dr. Karki');
});

test('a slow test and medicine means: pay for both, lab, pharmacy, and the doctor another day', () => {
  const report = { ...REPORT, takesDays: true };
  const answer = describe({ place: WINDOW, report, mustPayFor: ['lab', 'pharmacy'] });
  assert.deepEqual(kindsOf(answer), ['payment', 'lab', 'pharmacy', 'doctor']);
  assert.match(answer.steps[3].detail, /another day/);
});

test('medicine only ends at home', () => {
  const answer = describe({ place: { ...WINDOW, kind: 'pharmacy', name: 'Pharmacy 1' } });
  assert.deepEqual(kindsOf(answer), ['pharmacy']);
  assert.equal(answer.text, 'After that you can go home.');
});

test('the first step says when it is their turn, and when no desk is open', () => {
  const first = (change) => describe({ place: { ...WINDOW, ...change } }).steps[0].detail;
  assert.equal(first({ isCalled: true }), 'It is your turn. Go now');
  assert.equal(first({ hasStation: false, waitMinutes: null }), 'Wait there until a desk opens');
  assert.equal(first({ waitMinutes: 0 }), 'Go now. No wait');
});
