import { ApiError } from '@/lib/api/ApiError';

/** Sent to the window when the server says that nobody is signed in, and when someone is again. */
export const SIGNED_OUT_EVENT = 'signed-out';
export const SIGNED_IN_EVENT = 'signed-in';

// Only these need a sign-in for certain, so only they can show that someone is back.
const refusedPaths = new Set();

// On a weak signal a request can stay without an answer for minutes. Without a limit, the page
// would wait with it. Reading is soon given up, because asking again does no harm.
const READ_LIMIT = 12_000;
// Sending waits a little longer than the server waits for its database, so that the person sees
// the real answer.
const SEND_LIMIT = 35_000;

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

async function request(path, options, timeLimit = SEND_LIMIT) {
  const signal = AbortSignal.timeout(timeLimit);
  const response = await fetch(path, { ...options, signal }).catch(refuseNoConnection);

  // A crashed server may answer with a web page instead of JSON.
  const answer = await response.json().catch(() => {
    if (signal.aborted) refuseNoConnection();
  });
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

function refuseNoConnection() {
  throw new ApiError(0, 'no_connection', 'No connection. Check your internet and try again.');
}

function announceSignedOut(path) {
  refusedPaths.add(path);
  globalThis.dispatchEvent?.(new Event(SIGNED_OUT_EVENT));
}

function announceSignedIn() {
  refusedPaths.clear();
  globalThis.dispatchEvent?.(new Event(SIGNED_IN_EVENT));
}
