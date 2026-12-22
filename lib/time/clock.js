const NEPAL = 'Asia/Kathmandu';
const MINUTE = 60 * 1000;

/**
 * Works out what the demo clock shows at a real moment.
 * Time passes at normal speed until `startedAt`, and at `speed` after it.
 * The settings are shared by every process, so the website and the demo script always agree.
 */
export function moveClock(realTime, { offsetMinutes = 0, speed = 1, startedAt = realTime }) {
  const sinceStart = Math.max(0, realTime - startedAt);
  const extraFromSpeed = sinceStart * (speed - 1);
  return new Date(realTime.getTime() + extraFromSpeed + offsetMinutes * MINUTE);
}

/** The current time. All server code asks this function, never `new Date()`. */
export function now() {
  const { DEMO_CLOCK_OFFSET_MINUTES, DEMO_CLOCK_SPEED, DEMO_CLOCK_STARTED_AT } = process.env;
  return moveClock(new Date(), {
    offsetMinutes: Number(DEMO_CLOCK_OFFSET_MINUTES || 0),
    speed: Number(DEMO_CLOCK_SPEED || 1),
    startedAt: DEMO_CLOCK_STARTED_AT ? new Date(DEMO_CLOCK_STARTED_AT) : undefined,
  });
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

// Times reach the browser as text, so this accepts text as well as Date objects.
function formatInNepal(time, options) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: NEPAL, ...options }).format(new Date(time));
}
