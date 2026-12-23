import { z } from 'zod';
import { addressIdSchema, idSchema } from '@/lib/validation/id';

export const patientSchema = z.object({
  patientId: idSchema('Choose who the visit is for.'),
});

export const takeNumberSchema = patientSchema.extend({
  departmentId: idSchema('Choose a department.'),
  // Sent only after someone was asked, because the doctor of their follow-up is away.
  acceptsOtherDoctor: z.boolean('Say whether another doctor is fine.').default(false),
  // Sent only after someone was asked, because their report is ready and that visit is free.
  acceptsFee: z.boolean('Say whether the fee is fine.').default(false),
});

/** Reception can say in the same step that it has seen the patient's card. */
export const receptionCheckInSchema = takeNumberSchema.extend({
  hasCard: z.boolean('Say whether you have seen a card.'),
});

export const ticketSchema = z.object({
  id: addressIdSchema('We could not find this ticket.'),
});

/** The day that the phone showed, for a patient whose doctor has left. */
export const anotherDaySchema = ticketSchema.extend({
  startsAt: z.iso.datetime('Choose when you come back.'),
});
