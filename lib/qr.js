import { createHmac } from 'node:crypto';

const BLOCK_MINUTES = 30;
const BLOCK = BLOCK_MINUTES * 60 * 1000;
const CODE_LENGTH = 10;
const OLD_BLOCKS_TO_KNOW = 48; // one day

/** The code for the check-in screen now, and the moment when the next one replaces it. */
export function makeCheckInCode(now) {
  const block = blockOf(now);
  return { code: codeOfBlock(block), changesAt: new Date((block + 1) * BLOCK) };
}

/**
 * Says what is wrong with a scanned code, or null when it is right.
 * The code before the current one still works, so nobody is refused for scanning just as it changed.
 */
export function findQrProblem(code, now) {
  const block = blockOf(now);
  if (code === codeOfBlock(block) || code === codeOfBlock(block - 1)) return null;

  // An honest old code gets its own message, because the person only has to scan again.
  for (let age = 2; age <= OLD_BLOCKS_TO_KNOW; age += 1) {
    if (code === codeOfBlock(block - age)) return 'code_too_old';
  }
  return 'wrong_code';
}

/** Signs a text, so that we can see later that it came from us and was not changed. */
export function sign(text) {
  const secret = process.env.CHECK_IN_SECRET;
  if (!secret) throw new Error('CHECK_IN_SECRET is missing. Copy it from .env.example to .env.');
  return createHmac('sha256', secret).update(text).digest('hex');
}

function blockOf(now) {
  return Math.floor(now.getTime() / BLOCK);
}

function codeOfBlock(block) {
  return sign(String(block)).slice(0, CODE_LENGTH);
}
