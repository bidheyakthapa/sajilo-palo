import { readCookie } from '@/lib/auth/readCookie';

const NAME = 'session';

// HttpOnly keeps the token away from scripts in the page. SameSite stops other websites
// from sending it along with their own forms.
const RULES = 'Path=/; HttpOnly; SameSite=Lax';

/** The header that makes the browser keep the token for some hours. */
export function makeSessionCookie(token, hours) {
  return `${NAME}=${token}; Max-Age=${hours * 60 * 60}; ${RULES}`;
}

/** The header that makes the browser forget the token. */
export const EMPTY_SESSION_COOKIE = `${NAME}=; Max-Age=0; ${RULES}`;

/** The token that the browser sent, or undefined. */
export function readSessionToken(request) {
  return readCookie(request, NAME);
}
