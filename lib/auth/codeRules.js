import { randomInt } from 'node:crypto';

export const CODE_MINUTES = 5;
const MAX_TRIES = 5;

/** Makes a code such as '0482'. */
export function makeCode() {
  return String(randomInt(10_000)).padStart(4, '0');
}

/**
 * Says what is wrong with a typed code, or null when it is right.
 * `saved` is the code we made, as { code, expiresAt, tries }, or null if there is none.
 * The try that uses up the limit already answers 'too_many_tries'.
 */
export function findCodeProblem(saved, typedCode, now) {
  if (!saved || saved.expiresAt <= now) return 'code_too_old';
  if (saved.tries >= MAX_TRIES) return 'too_many_tries';
  if (saved.code === typedCode) return null;
  return saved.tries + 1 >= MAX_TRIES ? 'too_many_tries' : 'wrong_code';
}
