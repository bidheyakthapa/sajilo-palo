import { apiRoute } from '@/lib/api/route';
import { giveNewPin } from '@/lib/services/admin/staff/changeStaff';
import { newPinSchema } from '@/lib/validation/admin/staff';

export const POST = apiRoute({
  roles: ['admin'],
  schema: newPinSchema,
  handler: ({ input }) => giveNewPin(input),
});
