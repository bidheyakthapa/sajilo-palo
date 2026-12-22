import { apiRoute } from '@/lib/api/route';
import { startVisit } from '@/lib/services/doctor/startVisit';
import { stopSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: ['doctor'],
  schema: stopSchema,
  handler: ({ user, input }) => startVisit(user, input.stopId),
});
