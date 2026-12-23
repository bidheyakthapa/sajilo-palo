import { z } from 'zod';
import { STAFF_ROLES } from '@/lib/auth/places';
import { addressIdSchema, idSchema } from '@/lib/validation/id';
import { agreedToField, nameField, pinField, staffNoField } from '@/lib/validation/admin/fields';

/** Doctors need a department and working days, so they are added on their own page. */
export const OTHER_ROLES = STAFF_ROLES.filter((role) => role !== 'doctor');

const idField = addressIdSchema('We could not find this person.');

export const addStaffSchema = z.object({
  name: nameField,
  role: z.enum(OTHER_ROLES, 'Choose where this person works.'),
  staffNo: staffNoField,
  pin: pinField,
});

export const newPinSchema = z.object({
  id: idField,
  pin: pinField,
  letsBackIn: z.boolean('Say whether this person works here again.').default(false),
});

export const blockStaffSchema = z.object({ id: idField, agreedTo: agreedToField });

const deskIdField = addressIdSchema('We could not find this desk.');

export const openDeskSchema = z.object({
  id: deskIdField,
  staffId: idSchema('Choose who works there.'),
});

export const closeDeskSchema = z.object({ id: deskIdField, agreedTo: agreedToField });
