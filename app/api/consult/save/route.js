import { apiRoute } from '@/lib/api/route';
import { saveVisit } from '@/lib/services/doctor/saveVisit';
import { visitSchema } from '@/lib/validation/consultation';

export const POST = apiRoute({
  roles: ['doctor'],
  schema: visitSchema,
  handler: ({ user, input }) => saveVisit(user, input),
});
