import { apiRoute } from '@/lib/api/route';
import { listVisits } from '@/lib/services/reception/listVisits';
import { searchSchema } from '@/lib/validation/reception';

export const GET = apiRoute({
  roles: ['reception'],
  schema: searchSchema,
  handler: ({ input }) => listVisits(input),
});
