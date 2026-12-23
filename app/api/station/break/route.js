import { apiRoute } from '@/lib/api/route';
import { takeBreak } from '@/lib/services/doctor/breaks';
import { breakSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: ['doctor'],
  schema: breakSchema,
  handler: ({ user, input }) => takeBreak(user, input.kind),
});
