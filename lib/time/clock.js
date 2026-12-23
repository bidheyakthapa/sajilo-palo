import { moveClock, readDemoSettings } from '@/lib/time/demoClock';

const NEPAL = 'Asia/Kathmandu';

/** The current time. All server code asks this function, never `new Date()`. */
export function now() {
  return moveClock(new Date(), readDemoSettings());
}

/** The date in Nepal as '2026-12-22'. */
export function dateInNepal(time) {
  const dayFirst = formatInNepal(time, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return dayFirst.split('/').reverse().join('-');
}

/** Today's date in Nepal as '2026-12-22'. */
export function todayInNepal() {
  return dateInNepal(now());
}

/** The time of day in Nepal as '14:05:00', in the same shape as a time from the database. */
export function clockInNepal(time) {
  return formatInNepal(time, { timeStyle: 'medium' });
}

/** A moment as { date: '2026-12-22', clock: '14:05' }, the way a doctor's plan is written. */
export function momentInNepal(time) {
  return { date: dateInNepal(time), clock: clockInNepal(time).slice(0, 5) };
}

/** '11:15' or '1:00'. The hospital is open only in the day, so am and pm are left out. */
export function formatTime(time) {
  const text = formatInNepal(time, { hour: 'numeric', minute: '2-digit', hour12: true });
  return text.replace(/\s*[ap]m$/i, '');
}

/** '22 December' */
export function formatDate(time) {
  return formatInNepal(time, { day: 'numeric', month: 'long' });
}

/** 'Tuesday 22 December' */
export function formatDayAndDate(time) {
  return formatInNepal(time, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** 'Tue 29 Dec' */
export function formatShortDate(time) {
  return formatInNepal(time, { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
}

/** 'Tue 29' */
export function formatShortDay(time) {
  return formatShortDate(time).split(' ').slice(0, 2).join(' ');
}

/** 'Tuesday' */
export function formatWeekday(time) {
  return formatInNepal(time, { weekday: 'long' });
}

/** 'December' */
export function formatMonth(time) {
  return formatInNepal(time, { month: 'long' });
}

/** 'Tue 29 December', where 'Tuesday' does not fit. */
export function formatShortDayAndDate(time) {
  return formatInNepal(time, { weekday: 'short', day: 'numeric', month: 'long' }).replace(',', '');
}

// Times reach the browser as text, so this accepts text as well as Date objects.
function formatInNepal(time, options) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: NEPAL, ...options }).format(new Date(time));
}
