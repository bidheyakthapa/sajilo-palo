import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';
import { versionField, weekdayField } from '@/lib/validation/admin/fields';

export const bookingDutySchema = z.object({
  departmentId: idSchema('Choose a department.'),
  version: versionField,
  days: z.array(
    z.object(
      {
        weekday: weekdayField,
        // Empty when nobody takes bookings on that day.
        stationId: idSchema('Choose a doctor.').nullable(),
      },
      'Choose a doctor for each day.',
    ),
    'Choose a doctor for each day.',
  ),
});
