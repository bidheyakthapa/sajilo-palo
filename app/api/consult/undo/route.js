import { apiRoute } from '@/lib/api/route';
import { undoVisit } from '@/lib/services/doctor/undoVisit';
import { stopSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: ['doctor'],
  schema: stopSchema,
  handler: ({ user, input }) => undoVisit(user, input.stopId),
});
