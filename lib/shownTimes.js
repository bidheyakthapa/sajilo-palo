import { splitDay } from '@/lib/time/partsOfDay';

/*
 * What a page with free times shows. The answers refresh by themselves and can come late, so
 * these rules keep the page and its button about the same doctor, day and time.
 */

/**
 * The times of the chosen doctor, or null while the page still has those of another one. Without
 * a choice, `doctorId` is null and the answer is about the patient's own doctor.
 */
export function timesOfChosenDoctor(times, doctorId) {
  return doctorId === null || times.doctorId === doctorId ? times : null;
}

/**
 * The day and the part of it that are open, as { day, parts, part }. A chosen time is always in
 * sight. Without one, it is the chosen day with the part that the patient wants, or else the part
 * with the first time that they can take.
 */
export function findOpenTimes(days, { time, date, wantedPart }) {
  const day =
    days.find(({ times }) => times.includes(time)) ??
    days.find((each) => each.date === date) ??
    days[0];
  const parts = splitDay(day.times);
  const part =
    parts.find(({ times }) => times.includes(time)) ??
    parts.find(({ name }) => name === wantedPart) ??
    parts.find(({ times }) => times.some((each) => !day.clashes[each])) ??
    parts[0];
  return { day, parts, part };
}
