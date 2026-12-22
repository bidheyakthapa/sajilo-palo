import { ApiError } from '@/lib/api/ApiError';

/** Sent to the window when the server says that nobody is signed in, and when someone is again. */
export const SIGNED_OUT_EVENT = 'signed-out';
export const SIGNED_IN_EVENT = 'signed-in';

// Only these need a sign-in for certain, so only they can show that someone is back.
const refusedPaths = new Set();

/** Reads data from our API. Throws an ApiError with a message that can be shown. */
export function getJson(path) {
  return request(path, { method: 'GET' });
}

/** Sends data to our API. `method` is 'POST', 'PATCH' or 'DELETE'. */
export function sendJson(method, path, data = {}) {
  return request(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
}

/** Sends a form that may hold a file. What is null or undefined is left out. */
export function sendForm(method, path, data) {
  const body = new FormData();
  for (const [name, value] of Object.entries(data)) {
    if (value !== null && value !== undefined) body.append(name, value);
  }
  return request(path, { method, body });
}

async function request(path, options) {
  const response = await fetch(path, options).catch(() => {
    throw new ApiError(0, 'no_connection', 'No connection. Check your internet and try again.');
  });

  // A crashed server may answer with a web page instead of JSON.
  const answer = await response.json().catch(() => undefined);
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

function announceSignedOut(path) {
  refusedPaths.add(path);
  globalThis.dispatchEvent?.(new Event(SIGNED_OUT_EVENT));
}

function announceSignedIn() {
  refusedPaths.clear();
  globalThis.dispatchEvent?.(new Event(SIGNED_IN_EVENT));
}
