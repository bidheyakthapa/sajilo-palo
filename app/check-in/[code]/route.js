import { makeScanCookie } from '@/lib/auth/scanCookie';
import { findQrProblem } from '@/lib/qr';
import { now } from '@/lib/time/clock';

/**
 * The link inside the QR code. A phone camera opens it, so it answers by sending the browser to
 * a page and not with data. A good scan is remembered in a cookie.
 */
export async function GET(request, { params }) {
  const { code } = await params;
  const problem = findQrProblem(code, now());
  if (problem) return goTo(`/check-in/not-accepted?problem=${problem}`);
  return goTo('/patient/join', { 'Set-Cookie': makeScanCookie(now()) });
}

// A path without a host keeps the phone on the address that it used to get here.
function goTo(path, headers = {}) {
  return new Response(null, { status: 303, headers: { Location: path, ...headers } });
}
