import { ApiError } from '@/lib/api/ApiError';

/** Sent to the window when the server says that nobody is signed in, and when someone is again. */
export const SIGNED_OUT_EVENT = 'signed-out';
export const SIGNED_IN_EVENT = 'signed-in';

// Only these need a sign-in for certain, so only they can show that someone is back.
const refusedPaths = new Set();

// How long to wait for an answer. On a weak signal it may never come, and without a limit the
// page would wait for ever.
// Reading is given up soon, because asking again does no harm.
const READ_LIMIT = 10_000;
// Sending waits a little longer than the server waits for its database (lib/db/pool.js). Before
// that, nobody can know whether it was done.
const SEND_LIMIT = 35_000;
// A file of 5 MB takes its time on a weak signal.
const FILE_LIMIT = 120_000;

/** Reads data from our API. Throws an ApiError with a message that can be shown. */
export function getJson(path) {
  return request(path, { method: 'GET' }, READ_LIMIT);
}

/**
 * Sends data to our API. `method` is 'POST', 'PATCH' or 'DELETE'.
 * `timeLimit` is in milliseconds. Give a longer one for something big, such as a file.
 */
export function sendJson(method, path, data = {}, timeLimit) {
  const options = {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  };
  return request(path, options, timeLimit);
}

/** Sends a form that may hold a file. What is null or undefined is left out. */
export function sendForm(method, path, data) {
  const body = new FormData();
  for (const [name, value] of Object.entries(data)) {
    if (value !== null && value !== undefined) body.append(name, value);
  }
  return request(path, { method, body }, FILE_LIMIT);
}

async function request(path, options, timeLimit = SEND_LIMIT) {
  const signal = AbortSignal.timeout(timeLimit);
  const isReading = options.method === 'GET';
  const response = await fetch(path, { ...options, signal }).catch(() => {
    throw isReading ? noConnection() : noAnswer();
  });

  // The answer can break off in the middle, and a crashed server may send a web page.
  const answer = await response.json().catch(() => undefined);
  if (answer === undefined && !isReading) throw noAnswer();
  if (answer === undefined && signal.aborted) throw noConnection();
  if (response.ok && answer !== undefined) {
    if (refusedPaths.has(path)) announceSignedIn();
    return answer;
  }

  const { code, message, fields } = answer?.error ?? {
    code: 'server_error',
    message: 'Something went wrong. Please try again.',
  };
  if (code === 'not_signed_in') announceSignedOut(path);
  throw new ApiError(response.status, code, message, fields);
}

function noConnection() {
  return new ApiError(0, 'no_connection', 'No connection. Check your internet and try again.');
}

// Something was sent, and the browser cannot know if it arrived. The server may have done it, and
// a screen for staff may show the next patient already. So this never says "try again".
function noAnswer() {
  const message =
    'No answer came. Check your internet. It may have worked, so look at the screen before you press again.';
  return new ApiError(0, 'no_answer', message);
}

function announceSignedOut(path) {
  refusedPaths.add(path);
  globalThis.dispatchEvent?.(new Event(SIGNED_OUT_EVENT));
}

function announceSignedIn() {
  refusedPaths.clear();
  globalThis.dispatchEvent?.(new Event(SIGNED_IN_EVENT));
}
