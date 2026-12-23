import { z } from 'zod';
import { BOOKED_ALREADY, COME_BACK_CHOICES } from '@/lib/comeBack';
import { addressIdSchema, idSchema } from '@/lib/validation/id';
import { stopSchema } from '@/lib/validation/station';
import { cleanLines } from '@/lib/validation/text';

/** For how many days a medicine can be given. */
export const MEDICINE_DAYS = [1, 3, 5, 7, 10, 14, 30];

const COME_BACK_VALUES = [...COME_BACK_CHOICES.map(({ value }) => value), BOOKED_ALREADY];
const LONGEST_NOTE = 2000;

const noteSchema = z
  .string('Type the notes again.')
  .overwrite(cleanLines)
  .max(LONGEST_NOTE, `This is too long. Use up to ${LONGEST_NOTE} letters.`);

const medicineSchema = z
  .object(
    {
      medicineId: idSchema('Choose a medicine from the list.'),
      morning: z.boolean('Choose morning, day or night.'),
      day: z.boolean('Choose morning, day or night.'),
      night: z.boolean('Choose morning, day or night.'),
      days: z
        .int('Choose for how many days.')
        .refine((days) => MEDICINE_DAYS.includes(days), 'Choose for how many days.'),
    },
    'Choose the medicine again.',
  )
  .refine(({ morning, day, night }) => morning || day || night, 'Choose morning, day or night.');

/** Everything a doctor saves about one visit. The next place is worked out and not sent. */
export const visitSchema = stopSchema
  .extend({
    patientSummary: noteSchema,
    privateNotes: noteSchema,
    testIds: z
      .array(idSchema('Choose a test from the list.'), 'Choose the tests again.')
      .refine(hasNoRepeats, 'A test is chosen twice.'),
    medicines: z
      .array(medicineSchema, 'Choose the medicine again.')
      .refine(
        (medicines) => hasNoRepeats(medicines.map(({ medicineId }) => medicineId)),
        'A medicine is chosen twice.',
      ),
    comeBack: z.enum(COME_BACK_VALUES, 'Choose when they come back.'),
    followUpAt: z.iso.datetime('Choose when they come back.').nullable(),
    sendToId: idSchema('Choose a department.').nullable(),
  })
  // A return visit without a time would be lost without a word.
  .refine(({ comeBack, followUpAt }) => (comeBack === 'none') === (followUpAt === null), {
    path: ['followUpAt'],
    message: 'There is no time for the next visit yet. Choose again, or choose No need.',
  })
  .refine(({ sendToId, testIds }) => sendToId === null || testIds.length === 0, {
    path: ['sendToId'],
    message: 'Do the tests first, or remove them. You can send the patient on after the report.',
  });

export const freeTimeSchema = z.object({
  from: z.iso.date('Pick a date.'),
});

export const transferChoicesSchema = z.object({
  stopId: addressIdSchema('There is no patient on the screen.'),
});

function hasNoRepeats(ids) {
  return new Set(ids).size === ids.length;
}
