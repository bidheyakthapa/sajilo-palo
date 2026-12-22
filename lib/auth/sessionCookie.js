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

/** Reads the token from the Cookie header, which looks like 'theme=dark; session=9f3c'. */
export function readSessionToken(request) {
  const cookies = request.headers.get('cookie')?.split('; ') ?? [];
  const cookie = cookies.find((text) => text.startsWith(`${NAME}=`));
  return cookie?.slice(NAME.length + 1);
}
