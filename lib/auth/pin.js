import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const HASH_BYTES = 64;
const scryptAsync = promisify(scrypt);

/** Turns a PIN into 'salt:hash'. The salt makes two equal PINs look different. */
export async function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(pin, salt, HASH_BYTES);
  return `${salt}:${hash.toString('hex')}`;
}

/** Says whether a typed PIN matches the 'salt:hash' that hashPin made. */
export async function checkPin(pin, pinHash) {
  const [salt, savedHash] = pinHash.split(':');
  const hash = await scryptAsync(pin, salt, HASH_BYTES);
  // This takes equally long for every wrong PIN, so the time gives no hint.
  return timingSafeEqual(hash, Buffer.from(savedHash, 'hex'));
}
