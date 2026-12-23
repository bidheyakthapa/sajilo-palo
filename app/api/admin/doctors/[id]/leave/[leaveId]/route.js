import { apiRoute } from '@/lib/api/route';
import { removeLeave } from '@/lib/services/admin/doctors/changeLeave';
import { removeLeaveSchema } from '@/lib/validation/admin/doctor';

export const DELETE = apiRoute({
  roles: ['admin'],
  schema: removeLeaveSchema,
  handler: ({ input }) => removeLeave(input),
});
