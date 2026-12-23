import { z } from 'zod';

// Everything that draws nothing, except the two joiners that Nepali spelling needs
// and the characters that count as spaces.
const INVISIBLE = /(?![\u200C\u200D\s])[\p{Cc}\p{Default_Ignorable_Code_Point}]/gu;

/** Removes invisible characters, and turns any run of spaces and new lines into one space. */
export function cleanText(text) {
  return text.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
}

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
    .overwrite(cleanText)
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
