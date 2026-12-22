import { MINUTE } from './rules.js';

/**
 * The appointment times that are still free with one doctor on one day. The day is cut into
 * equal parts, and a part is left out when it touches a break or someone else's time.
 * @param {object} day
 * @param {number} day.startsAt When the doctor starts
 * @param {number} day.endsAt When the doctor goes home
 * @param {number} day.slotMinutes How long one appointment is
 * @param {number} day.dailyLimit The most appointments that the doctor takes in a day
 * @param {import('./types.js').Break[]} day.breaks
 * @param {number[]} day.taken The start of every appointment on that day
 * @returns {number[]} The earliest first
 */
export function listFreeTimes({ startsAt, endsAt, slotMinutes, dailyLimit, breaks, taken }) {
  if (taken.length >= dailyLimit) return [];

  const length = slotMinutes * MINUTE;
  const busy = [...breaks, ...taken.map((time) => ({ startsAt: time, endsAt: time + length }))];
  const times = [];
  for (let time = startsAt; time + length <= endsAt; time += length) {
    const isBusy = busy.some((other) => time < other.endsAt && other.startsAt < time + length);
    if (!isBusy) times.push(time);
  }
  return times;
}
