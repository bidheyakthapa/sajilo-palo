import { z } from 'zod';
import { cleanLine } from '@/lib/validation/text';

/** The choices on every form that adds a person. */
export const SEXES = [
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
  { value: 'other', label: 'Other' },
];

/** The details of any patient. Other forms that add a person extend this. */
export const personSchema = z.object({
  name: z
    .string('Type the full name.')
    .overwrite(cleanLine)
    .min(2, 'Type the full name.')
    .max(80, 'This name is too long.')
    .regex(/\p{L}/u, 'Use letters in the name.'),
  // The page sends text. Reading an empty box as a number would give 0, a real age.
  age: z.coerce
    .string('Type the age.')
    .trim()
    .regex(/^\d{1,3}$/, 'Type the age.')
    .transform(Number)
    .refine((age) => age <= 120, 'Check the age. It is too high.'),
  sex: z.enum(
    SEXES.map(({ value }) => value),
    'Choose female, male or other.',
  ),
});
