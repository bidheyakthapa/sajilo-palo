import { z } from 'zod';
import { agreedToField } from '@/lib/validation/admin/fields';
import { idSchema } from '@/lib/validation/id';
import { personSchema } from '@/lib/validation/person';
import { cleanLine } from '@/lib/validation/text';

/** A new patient at the desk. Not everyone has a phone, so it may stay empty. */
export const addPatientSchema = personSchema.extend({
  phone: z
    .string('Type the 10-digit phone number, or leave it empty.')
    .trim()
    .regex(/^(\d{10})?$/, 'Type the 10-digit phone number, or leave it empty.'),
  departmentId: idSchema('Choose a department.'),
  hasCard: z.boolean('Say whether you have seen a card.'),
  agreedTo: agreedToField,
});

export const LONGEST_SEARCH = 80;

export const searchSchema = z.object({
  search: z
    .string('Type the search again.')
    .overwrite(cleanLine)
    .max(LONGEST_SEARCH, 'This search is too long.')
    .default(''),
});
