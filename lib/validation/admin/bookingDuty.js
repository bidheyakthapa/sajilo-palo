import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';
import { versionField } from '@/lib/validation/admin/fields';

export const bookingDutySchema = z.object({
  departmentId: idSchema('Choose a department.'),
  version: versionField,
  days: z.array(
    z.object({
      weekday: z.int('Choose a day of the week.').min(0).max(6),
      // Empty when nobody takes bookings on that day.
      stationId: idSchema('Choose a doctor.').nullable(),
    }),
    'Choose a doctor for each day.',
  ),
});
