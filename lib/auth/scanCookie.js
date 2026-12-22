import { readCookie } from '@/lib/auth/readCookie';
import { sign } from '@/lib/qr';

const NAME = 'scan';
const SCAN_MINUTES = 15;

/**
 * The header that makes the browser remember a good scan, so there is time to sign in.
 * The cookie says when it ends and carries our signature. Without the signature, anyone could
 * write their own.
 */
export function makeScanCookie(now) {
  const endsAt = String(now.getTime() + SCAN_MINUTES * 60 * 1000);
  const value = `${endsAt}.${signScan(endsAt)}`;
  return `${NAME}=${value}; Max-Age=${SCAN_MINUTES * 60}; Path=/; HttpOnly; SameSite=Lax`;
}

/** Says whether the person behind a request scanned the code in the last 15 minutes. */
export function hasFreshScan(request, now) {
  const [endsAt, signature] = readCookie(request, NAME)?.split('.') ?? [];
  return signature === signScan(endsAt) && Number(endsAt) > now.getTime();
}

// The word in front makes sure that a check-in code can never pass for a cookie.
function signScan(endsAt) {
  return sign(`scan ${endsAt}`);
}
