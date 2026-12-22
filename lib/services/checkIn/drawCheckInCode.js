import QRCode from 'qrcode';
import { makeCheckInCode } from '@/lib/qr';
import { now } from '@/lib/time/clock';

/** The QR picture for the check-in screen now, and when the next one comes. */
export async function drawCheckInCode() {
  const { code, changesAt } = makeCheckInCode(now());
  const address = process.env.APP_URL;
  if (!address) throw new Error('APP_URL is missing. Copy it from .env.example to .env.');

  const link = new URL(`/check-in/${code}`, address).href;
  return { picture: await QRCode.toDataURL(link, { width: 860, margin: 0 }), changesAt };
}
