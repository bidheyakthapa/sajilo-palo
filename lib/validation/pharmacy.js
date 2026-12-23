import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';

const TICK_EACH = 'Tick each medicine you have given.';

const medicineSchema = z.object(
  { id: idSchema('We could not find this medicine.'), isTicked: z.boolean(TICK_EACH) },
  'We could not find this medicine.',
);

/** Every medicine on the screen, with whether the pharmacist has ticked it. */
export const giveMedicineSchema = z.object({
  stopId: idSchema('There is no patient on the screen.'),
  medicines: z
    .array(medicineSchema, TICK_EACH)
    .refine((all) => all.every(({ isTicked }) => isTicked), TICK_EACH),
});
