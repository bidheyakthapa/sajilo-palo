import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';

/** The patient that the screen shows. The server checks that they are still there. */
export const stopSchema = z.object({
  stopId: idSchema('There is no patient on the screen.'),
});

export const paymentSchema = stopSchema.extend({
  status: z.enum(['paid', 'free'], 'Choose Paid or No charge.'),
});
