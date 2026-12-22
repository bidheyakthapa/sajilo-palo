import { z } from 'zod';
import { addressIdSchema, idSchema } from '@/lib/validation/id';
import { visitSchema } from '@/lib/validation/visit';

const CHOOSE_DOCTOR = 'Choose a doctor.';

const startsAtSchema = z.iso
  .datetime({ error: 'Choose a time.' })
  .transform((text) => new Date(text));

/** Asks for the free times of a clinic, for one person of the account. */
export const bookingTimesSchema = z.object({
  patientId: addressIdSchema('Choose who the visit is for.'),
  departmentId: addressIdSchema('Choose a department.'),
});

export const bookingSchema = z.object({
  patientId: idSchema('Choose who the visit is for.'),
  departmentId: idSchema('Choose a department.'),
  startsAt: startsAtSchema,
});

/** Asks for the free times of a visit. `doctorId` is only for someone whose doctor is away. */
export const visitTimesSchema = visitSchema.extend({
  doctorId: addressIdSchema(CHOOSE_DOCTOR).optional(),
});

/** A new time for a visit. The page checks it without the `id`, which is in the address. */
export const newTimeSchema = z.object({
  startsAt: startsAtSchema,
  doctorId: idSchema(CHOOSE_DOCTOR).optional(),
});

export const changeTimeSchema = visitSchema.extend(newTimeSchema.shape);

/** Reception gives someone the first time today, because they are here for their report. */
export const reportCheckInSchema = visitSchema.extend({
  doctorId: idSchema(CHOOSE_DOCTOR).optional(),
});
