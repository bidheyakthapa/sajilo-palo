import { apiRoute } from '@/lib/api/route';
import { addLeave } from '@/lib/services/admin/doctors/changeLeave';
import { addLeaveSchema } from '@/lib/validation/admin/doctor';

export const POST = apiRoute({
  roles: ['admin'],
  schema: addLeaveSchema,
  handler: ({ input }) => addLeave(input),
});
