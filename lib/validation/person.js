import { z } from 'zod';

const NO_HIDDEN_CHARACTERS = /^\P{Cc}*$/u;

/** The details of any patient. Other forms that add a person extend this. */
export const personSchema = z.object({
  name: z
    .string('Type the full name.')
    .trim()
    .min(2, 'Type the full name.')
    .max(80, 'This name is too long.')
    .regex(NO_HIDDEN_CHARACTERS, 'Type the name with letters only.'),
  // The page sends text. Reading an empty box as a number would give 0, a real age.
  age: z.coerce
    .string()
    .trim()
    .regex(/^\d{1,3}$/, 'Type the age.')
    .transform(Number)
    .refine((age) => age <= 120, 'Check the age. It is too high.'),
  sex: z.enum(['female', 'male', 'other'], 'Choose female, male or other.'),
});
