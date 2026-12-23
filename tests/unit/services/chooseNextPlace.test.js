import assert from 'node:assert/strict';
import { test } from 'node:test';
import { chooseNextPlace, describeNextPlace } from '@/lib/services/lab/chooseNextPlace';

const TODAY = '2026-12-22';
const DUE_TODAY = { missingCount: 1, readyOn: TODAY, doctorName: 'Dr. Sharma' };
const DUE_LATER = { missingCount: 1, readyOn: '2026-12-27', doctorName: 'Dr. Sharma' };
const READY = { missingCount: 0, readyOn: null, doctorName: 'Dr. Sharma' };
const PAID = [{ isPaid: true }];
const KEPT = [{ isPaid: false }];

function choose(report, medicines = [], isDoctorHere = true) {
  return chooseNextPlace({ report, medicines, isDoctorHere, today: TODAY });
}

test('a report today keeps the patient in the hospital, and a later one sends them home', () => {
  assert.equal(choose(DUE_TODAY), 'wait_here');
  assert.equal(choose(DUE_LATER), 'home_until_return');
});

test('a report that is ready leads to the doctor, or home when the doctor has left', () => {
  assert.equal(choose(READY), 'doctor');
  assert.equal(choose(READY, [], false), 'home_until_return');
});

test('paid medicine is fetched while waiting or before going home', () => {
  assert.equal(choose(DUE_TODAY, PAID), 'pharmacy');
  assert.equal(choose(DUE_LATER, PAID), 'pharmacy');
  assert.equal(choose(READY, PAID), 'doctor');
});

test('kept medicine waits for the doctor, and is paid for only before going home', () => {
  assert.equal(choose(DUE_TODAY, KEPT), 'wait_here');
  assert.equal(choose(READY, KEPT), 'doctor');
  assert.equal(choose(DUE_LATER, KEPT), 'payment');
  assert.equal(choose(READY, KEPT, false), 'payment');
});

test('without tests, the visit is over', () => {
  assert.equal(choose(null, [], false), 'home');
});

test('the staff can tell the patient what comes next', () => {
  const say = (place, report, goTo) => describeNextPlace({ place, code: 'M4', goTo, report });
  assert.equal(say('pharmacy', DUE_LATER, 'Pharmacy 1'), 'Send M4 to Pharmacy 1.');
  assert.equal(say('home', null), 'M4 is finished and can go home.');
  assert.equal(
    say('home_until_return', DUE_LATER),
    'M4 can go home. The report is due on Sunday 27 December.',
  );
  assert.equal(
    say('home_until_return', READY),
    'Dr. Sharma has left. M4 can go home and come back for free.',
  );
});
