import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';
import { personSchema } from '@/lib/validation/person';

/** Exactly this many digits. They stay text, because a PIN can begin with 0. */
export function digits(count, message) {
  return z.string(message).trim().regex(new RegExp(`^\\d{${count}}$`), message);
}

export const phoneSchema = z.object({
  phone: digits(10, 'Type your 10-digit phone number.'),
});

export const codeSchema = phoneSchema.extend({
  code: digits(4, 'Type the 4-digit code.'),
});

/** A new phone number sends its code again, together with the person's details. */
export const newPatientSchema = codeSchema.extend(personSchema.shape);

export const staffSignInSchema = z.object({
  staffNo: digits(4, 'Type your 4-digit staff number.'),
  pin: digits(6, 'Type your 6-digit PIN.'),
});

export const deskSchema = z.object({
  stationId: idSchema('Choose a desk.'),
});
