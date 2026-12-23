import { apiRoute } from '@/lib/api/route';
import { addStaff, listStaff } from '@/lib/services/admin/staff/changeStaff';
import { addStaffSchema } from '@/lib/validation/admin/staff';

export const GET = apiRoute({ roles: ['admin'], handler: () => listStaff() });

export const POST = apiRoute({
  roles: ['admin'],
  schema: addStaffSchema,
  handler: ({ input }) => addStaff(input),
});
