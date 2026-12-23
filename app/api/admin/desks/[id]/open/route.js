import { apiRoute } from '@/lib/api/route';
import { openDeskFor } from '@/lib/services/admin/desks/openDesk';
import { openDeskSchema } from '@/lib/validation/admin/staff';

export const POST = apiRoute({
  roles: ['admin'],
  schema: openDeskSchema,
  handler: ({ input }) => openDeskFor(input),
});
