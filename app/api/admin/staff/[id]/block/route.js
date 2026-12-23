import { apiRoute } from '@/lib/api/route';
import { blockStaff } from '@/lib/services/admin/staff/changeStaff';
import { blockStaffSchema } from '@/lib/validation/admin/staff';

export const POST = apiRoute({
  roles: ['admin'],
  schema: blockStaffSchema,
  handler: ({ input }) => blockStaff(input),
});
