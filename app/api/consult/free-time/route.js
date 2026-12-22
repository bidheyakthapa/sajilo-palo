import { apiRoute } from '@/lib/api/route';
import { findFreeTimeOfDoctor } from '@/lib/services/doctor/freeTime';
import { freeTimeSchema } from '@/lib/validation/visit';

export const GET = apiRoute({
  roles: ['doctor'],
  schema: freeTimeSchema,
  handler: ({ user, input }) => findFreeTimeOfDoctor(user, input.from),
});
