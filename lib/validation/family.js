import { z } from 'zod';
import { personSchema } from '@/lib/validation/person';

export const ADULT_AGE = 18;

/** What the person is to the account holder. The page shows it as 'Your son'. */
export const RELATIONS = [
  { value: 'son', label: 'Son' },
  { value: 'daughter', label: 'Daughter' },
  { value: 'father', label: 'Father' },
  { value: 'mother', label: 'Mother' },
  { value: 'husband', label: 'Husband' },
  { value: 'wife', label: 'Wife' },
  { value: 'brother', label: 'Brother' },
  { value: 'sister', label: 'Sister' },
  { value: 'relative', label: 'Other' },
];

/** Someone new in the family. An adult has to agree first. */
export const familyMemberSchema = personSchema
  .extend({
    relation: z.enum(
      RELATIONS.map(({ value }) => value),
      'Choose who this person is to you.',
    ),
    hasAgreed: z.boolean('Say whether this person agrees.'),
  })
  .refine(({ age, hasAgreed }) => !(Number(age) >= ADULT_AGE) || hasAgreed, {
    path: ['hasAgreed'],
    message: 'An adult must agree before you add them.',
    when: () => true, // also while other answers are missing, so all messages show at once
  });
