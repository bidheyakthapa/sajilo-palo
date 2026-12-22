import { POST as checkCode } from '@/app/api/auth/check-code/route';
import { POST as sendCode } from '@/app/api/auth/send-code/route';
import { POST as staffSignIn } from '@/app/api/auth/staff-sign-in/route';
import { testPin } from '@/db/seed/testPin';
import { setClock } from '@/lib/time/demoClock';
import { callRoute } from '@/tests/integration/callRoute';
import { NOW } from '@/tests/integration/testDatabase';

/** Moves the clock to some minutes after the start of the test day. */
export function moveClockTo(minutes) {
  setClock(new Date(NOW.getTime() + minutes * 60_000));
}

/** Asks for a code and returns the one shown on the screen. */
export async function getCode(phone) {
  const { body } = await callRoute(sendCode, { body: { phone } });
  return body.codeToShow;
}

/** A code with the right shape that is certainly wrong. */
export function otherCode(code) {
  return code === '1111' ? '2222' : '1111';
}

/** Signs in a patient and returns their cookie. */
export async function patientCookie(phone) {
  const code = await getCode(phone);
  return (await callRoute(checkCode, { body: { phone, code } })).cookie;
}

/** Signs in a staff member with their test PIN and returns their cookie. */
export async function staffCookie(staffNo) {
  const body = { staffNo, pin: testPin(staffNo) };
  return (await callRoute(staffSignIn, { body })).cookie;
}
