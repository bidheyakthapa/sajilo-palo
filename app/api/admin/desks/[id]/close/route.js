import { apiRoute } from '@/lib/api/route';
import { closeDesk } from '@/lib/services/admin/desks/closeDesk';
import { closeDeskSchema } from '@/lib/validation/admin/staff';

export const POST = apiRoute({
  roles: ['admin'],
  schema: closeDeskSchema,
  handler: ({ input }) => closeDesk(input),
});
