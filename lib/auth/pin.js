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

/** Hashes the typed PIN with the same salt, and compares the two hashes. */
export async function isRightPin(pin, pinHash) {
  const [salt, savedHash] = pinHash.split(':');
  const hash = await scryptAsync(pin, salt, HASH_BYTES);
  return timingSafeEqual(hash, Buffer.from(savedHash, 'hex'));
}
