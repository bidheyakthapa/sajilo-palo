import { timeInNepal } from '@/db/seed/dates';
import { addAfterDoctor, attachReport, LAB, sampleNext, TODAY } from '@/tests/integration/afterDoctor';
import { book, query, sendEveryoneHome } from '@/tests/integration/hospital';
import { moveClockTo, staffCookie } from '@/tests/integration/signIn';

/** The phone of Gita, whose blood culture takes days in these tests. */
export const GITA = '9800000003';
export const DAY = 24 * 60;

/** Starts a test on the first morning again, with nobody in the hospital and nothing booked. */
export async function startAgain() {
  moveClockTo(0);
  await query(`UPDATE settings SET value = $1 WHERE key = 'last_opened_on'`, [TODAY]);
  await query(`UPDATE stations SET status = 'open' WHERE name = 'Dr. Sharma'`);
  await sitAtLab();
  await sendEveryoneHome();
  await query(`UPDATE tickets SET status = 'done' WHERE status = 'waiting_report'`);
  await query(`UPDATE appointments SET status = 'cancelled'`);
}

/** Puts Rekha at Lab 1. Every new day frees the desks. */
export async function sitAtLab() {
  await query(
    `UPDATE stations SET status = 'open', staff_id = (SELECT id FROM staff WHERE staff_no = $1)
     WHERE name = 'Lab 1'`,
    [LAB],
  );
}

/** The lab takes Gita's sample now, and expects the report on `day`. */
export async function sampleGita(day) {
  const visit = await addAfterDoctor({ patient: 'Gita Basnet', at: 'Lab 1', tests: ['Blood culture'] });
  await sampleNext(await staffCookie(LAB), [day]);
  return { ...visit, orderId: visit.orderIds[0] };
}

/** Attaches the report on a later day. */
export async function reportOnDay(days, orderId) {
  moveClockTo(days * DAY);
  return attachReport(await staffCookie(LAB), { orderId, result: 'Clear' });
}

/** Books the visit that follows an earlier one, with Dr. Sharma at 11:00. */
export function bookReturn(consultationId, day) {
  const startsAt = timeInNepal(day, '11:00');
  return book({
    patient: 'Gita Basnet',
    doctor: 'Dr. Sharma',
    startsAt,
    kind: 'follow_up',
    consultationId,
  });
}
