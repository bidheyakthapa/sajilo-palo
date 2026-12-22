import { randomBytes, scrypt } from 'node:crypto';
import { promisify } from 'node:util';

const HASH_BYTES = 64;
const scryptAsync = promisify(scrypt);

/** Turns a PIN into 'salt:hash'. The salt makes two equal PINs look different. */
export async function hashPin(pin) {
  const salt = randomBytes(16).toString('hex');
  const hash = await scryptAsync(pin, salt, HASH_BYTES);
  return `${salt}:${hash.toString('hex')}`;
}
