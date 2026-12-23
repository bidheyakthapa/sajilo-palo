import { z } from 'zod';
import { personSchema } from '@/lib/validation/person';
import { digits } from '@/lib/validation/signIn';

/*
 * Parts that several forms of the admin share.
 */

export const nameField = personSchema.shape.name;
export const staffNoField = digits(4, 'Type a staff number with 4 digits.');
export const pinField = digits(6, 'Type a PIN with 6 digits.');

/** The text of the question that the admin said yes to. Empty when nothing was asked. */
export const agreedToField = z.string('We could not read your answer.').max(3000).default('');

/** Shows whether the admin saw the newest values. The server made it. */
export const versionField = z.string('Load this page again.').max(40, 'Load this page again.');

/** 0 is Sunday and 6 is Saturday. */
export const weekdayField = z
  .int('Choose a day of the week.')
  .min(0, 'Choose a day of the week.')
  .max(6, 'Choose a day of the week.');

/** A whole number from a box or a list. `tooHigh` is the message above `max`. */
export function numberField({ max, message, tooHigh }) {
  return z.coerce
    .string(message)
    .trim()
    .regex(/^\d{1,9}$/, message)
    .transform(Number)
    .refine((number) => number <= max, tooHigh);
}

/** A number that must be one of the choices in a list. An empty answer must not turn into 0. */
export function choiceField(choices, message) {
  return z.coerce
    .string(message)
    .regex(/^\d+$/, message)
    .transform(Number)
    .refine((number) => choices.includes(number), message);
}
