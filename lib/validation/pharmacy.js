import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';

const medicineSchema = z.object({
  id: idSchema('We could not find this medicine.'),
  isTicked: z.boolean('Tick each medicine you have given.'),
});

/** Every medicine on the screen, with whether the pharmacist has ticked it. */
export const giveMedicineSchema = z.object({
  stopId: idSchema('There is no patient on the screen.'),
  medicines: z
    .array(medicineSchema)
    .refine((all) => all.every(({ isTicked }) => isTicked), 'Tick each medicine you have given.'),
});
