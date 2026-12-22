import { ApiError } from '@/lib/api/ApiError';
import { readInput } from '@/lib/api/readInput';
import { findSignedInUser } from '@/lib/auth/session';

/** Use as `roles` for a route that needs no sign-in, such as the waiting room screen. */
export const ANYONE = 'anyone';

/**
 * Wraps every API route, so each one checks the role, checks the input and reports errors
 * the same way. `roles` is ANYONE or a list such as ['doctor'].
 * `handler` receives { user, input, request } and returns the data to send back. It may return
 * null for "not found", and nothing at all when there is nothing to say. A handler that must
 * also set a cookie returns a finished Response.
 */
export function apiRoute({ roles, schema, handler }) {
  if (!roles) throw new Error('An API route must say which roles may use it');

  return async function handleRequest(request, context) {
    try {
      const user = roles === ANYONE ? null : await findSignedInUser(request);
      checkRole(user, roles);
      const input = schema ? await readInput(request, context, schema) : undefined;
      const result = await handler({ user, input, request });
      if (result instanceof Response) return result;
      return Response.json(result === undefined ? { ok: true } : result);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Stops the request unless this user may use the route. */
export function checkRole(user, roles) {
  if (roles === ANYONE) return;
  if (!user) throw new ApiError(401, 'not_signed_in', 'Please sign in first.');
  if (!roles.includes(user.role)) {
    throw new ApiError(403, 'not_allowed', 'You are not allowed to do this.');
  }
}

function errorResponse(error) {
  if (error instanceof ApiError) {
    const { status, code, message, fields } = error;
    return Response.json({ error: { code, message, fields } }, { status });
  }

  // The details may be private, so they go to the server log and not to the person.
  console.error(error);
  const message = 'Something went wrong on our side. Please try again.';
  return Response.json({ error: { code: 'server_error', message } }, { status: 500 });
}
