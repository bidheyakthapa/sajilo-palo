const MINUTE = 60 * 1000;

/**
 * Works out what the demo clock shows at a real moment.
 * Time passes at normal speed until `startedAt`, and at `speed` after it.
 */
export function moveClock(realTime, { offsetMinutes = 0, speed = 1, startedAt = realTime }) {
  const sinceStart = Math.max(0, realTime - startedAt);
  const extraFromSpeed = sinceStart * (speed - 1);
  return new Date(realTime.getTime() + extraFromSpeed + offsetMinutes * MINUTE);
}

/**
 * Reads the demo settings: from .env, or as the test route has changed them in this program.
 * `npm run demo` does not use them. It keeps its own clock, and moves the website's through that
 * route. An empty setting is left out.
 */
export function readDemoSettings() {
  return {
    offsetMinutes: readNumber('DEMO_CLOCK_OFFSET_MINUTES'),
    speed: readNumber('DEMO_CLOCK_SPEED'),
    startedAt: readDate('DEMO_CLOCK_STARTED_AT'),
  };
}

function readNumber(name) {
  const text = process.env[name];
  if (!text) return undefined;

  const number = Number(text);
  if (!Number.isFinite(number)) throw new Error(`${name} must be a number, not "${text}"`);
  return number;
}

function readDate(name) {
  const text = process.env[name];
  if (!text) return undefined;

  const date = new Date(text);
  if (Number.isNaN(date.getTime())) throw new Error(`${name} must be a date, not "${text}"`);
  return date;
}

/**
 * Makes the clock show `time` from this moment on. Only the test route uses it. Without a
 * `speed`, time passes as fast as before. At 0 the clock stands still.
 * It changes the settings themselves, because every route in the running app reads those.
 */
export function setClock(time, speed) {
  const realTime = new Date();
  process.env.DEMO_CLOCK_STARTED_AT = realTime.toISOString();
  process.env.DEMO_CLOCK_OFFSET_MINUTES = String((time - realTime) / MINUTE);
  if (speed !== undefined) process.env.DEMO_CLOCK_SPEED = String(speed);
}
