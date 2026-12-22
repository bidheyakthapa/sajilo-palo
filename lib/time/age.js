import { todayInNepal } from '@/lib/time/clock';

/** We save the birth year, because an age is wrong after a year. */
export function birthYearOf(age) {
  return thisYear() - age;
}

export function ageOf(birthYear) {
  return thisYear() - birthYear;
}

function thisYear() {
  return Number(todayInNepal().slice(0, 4));
}
