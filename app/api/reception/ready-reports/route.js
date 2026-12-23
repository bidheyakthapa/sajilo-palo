import { apiRoute } from '@/lib/api/route';
import { listReadyReports } from '@/lib/services/reception/listReadyReports';
import { searchSchema } from '@/lib/validation/reception';

export const GET = apiRoute({
  roles: ['reception'],
  schema: searchSchema,
  handler: ({ input }) => listReadyReports(input),
});
