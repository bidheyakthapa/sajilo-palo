import { apiRoute } from '@/lib/api/route';
import { readVisit } from '@/lib/services/visits/readVisit';
import { visitSchema } from '@/lib/validation/visit';

export const GET = apiRoute({
  roles: ['patient'],
  schema: visitSchema,
  handler: ({ user, input }) => readVisit(user, input.id),
});
