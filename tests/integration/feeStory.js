import assert from 'node:assert/strict';
import { POST as bookRoute } from '@/app/api/appointments/route';
import { GET as timesRoute } from '@/app/api/appointments/times/route';
import { POST as settle } from '@/app/api/payment/route';
import { POST as callNext } from '@/app/api/station/call-next/route';
import { GET as readCounter } from '@/app/api/station/counter/route';
import { POST as leave } from '@/app/api/station/leave/route';
import { POST as anotherDay } from '@/app/api/ticket/[id]/another-day/route';
import { GET as readTicket } from '@/app/api/ticket/[id]/route';
import { openHospital } from '@/lib/services/openHospital';
import { callRoute } from '@/tests/integration/callRoute';
import {
  KARKI,
  press,
  saveVisit,
  SHARMA,
  startFresh,
  startNext,
  THAPA,
} from '@/tests/integration/doctor';
import { idOf, query, readLastStop, scannedCookie, takeNumber } from '@/tests/integration/hospital';
import { moveClockTo, patientCookie, staffCookie } from '@/tests/integration/signIn';

/*
 * Hari's way through the hospital, with the real buttons. Day 0 is Tuesday 22 December, 10:41.
 * Whoever pays then is covered until Tuesday 29 December, which is day 7.
 */
const HARI = '9800000002';
const DAY = 24 * 60;

/** Starts on day 0 again. Hari has never been here. */
export async function startOver() {
  await startFresh();
  await query(`UPDATE settings SET value = '2026-12-22' WHERE key = 'last_opened_on'`);
  await query(`UPDATE settings SET value = '7' WHERE key = 'free_follow_up_days'`);
  await query('UPDATE tickets SET appointment_id = NULL');
  await query('DELETE FROM appointments');
  await query('DELETE FROM payments');
  await query('UPDATE stops SET started_at = NULL');
}

export async function goToDay(day) {
  moveClockTo(day * DAY);
  await openHospital();
}

/** Takes a number on a day. The answer says whether Hari must pay. */
export async function come(day, department = 'Medicine') {
  await goToDay(day);
  const { status, body } = await takeNumber(await scannedCookie(HARI), 'Hari Shrestha', department);
  assert.equal(status, 200, body.error?.message);
  return body;
}

/** Pays at Window 1. A new day frees the desks, so the clerk sits down again. */
export async function pay(status = 'paid') {
  await query(`UPDATE stations SET status = 'open',
    staff_id = (SELECT id FROM staff WHERE staff_no = '3001') WHERE name = 'Window 1'`);
  const cookie = await staffCookie('3001');
  await press(callNext, cookie);
  const { current } = (await callRoute(readCounter, { cookie })).body;
  const answer = await press(settle, cookie, { stopId: current.stopId, status });
  assert.equal(answer.status, 200, answer.body.error?.message);
}

async function cookieOfDoctor(ticketId) {
  const { station } = await readLastStop(ticketId);
  const [{ staff_no: staffNo }] = await query('SELECT staff_no FROM staff WHERE name = $1', [
    station,
  ]);
  return staffCookie(staffNo);
}

/** The doctor in whose line Hari waits presses Start. Returns what is needed to save or undo. */
export async function start({ ticketId }) {
  const cookie = await cookieOfDoctor(ticketId);
  return { cookie, stopId: await startNext(cookie) };
}

/** A whole visit to the doctor. */
export async function beSeen(number) {
  const { cookie, stopId } = await start(number);
  assert.equal((await saveVisit(cookie, stopId)).status, 200);
}

/** Hari takes the other day that his phone offers, and gets that time back. */
export async function takeOtherDay(ticketId) {
  const phone = { cookie: await patientCookie(HARI), params: { id: ticketId } };
  const { nextFreeTime } = (await callRoute(readTicket, phone)).body.choice;
  const body = { startsAt: nextFreeTime };
  assert.equal((await callRoute(anotherDay, { ...phone, body })).status, 200);
  return nextFreeTime;
}

/** The doctor whom Hari needs leaves while he waits, so he comes on another day. */
export async function loseDoctor({ ticketId }) {
  assert.equal((await press(leave, await cookieOfDoctor(ticketId))).status, 200);
  return takeOtherDay(ticketId);
}

/**
 * Hari pays on day 0, but every Medicine doctor leaves while he does. He takes the day that his
 * phone offers. Returns that time.
 */
export async function payTooLate() {
  const { ticketId } = await come(0);
  await sendDoctorsHome();
  await pay();
  return takeOtherDay(ticketId);
}

/** Hari pays on day 0 and waits, and then every Medicine doctor leaves. Returns his number. */
export async function waitForNobody() {
  const number = await come(0);
  await pay();
  await sendDoctorsHome();
  return number;
}

async function sendDoctorsHome() {
  for (const staffNo of [KARKI, SHARMA, THAPA]) {
    assert.equal((await press(leave, await staffCookie(staffNo))).status, 200);
  }
}

/** The booking page of a department: { feeNote, days }, each day with its fee if they differ. */
export async function readBookingPage(department = 'Medicine') {
  const patientId = await idOf('patients', 'Hari Shrestha');
  const search = `patientId=${patientId}&departmentId=${await idOf('departments', department)}`;
  return (await callRoute(timesRoute, { cookie: await patientCookie(HARI), search })).body;
}

/** Books the first time of a date, and returns { id, feeNote }. */
export async function book(date) {
  const day = (await readBookingPage()).days.find((each) => each.date === date);
  const body = {
    patientId: await idOf('patients', 'Hari Shrestha'),
    departmentId: await idOf('departments', 'Medicine'),
    startsAt: day.times[0],
  };
  const answer = await callRoute(bookRoute, { cookie: await patientCookie(HARI), body });
  assert.equal(answer.status, 200, answer.body.error?.message);
  return answer.body;
}
