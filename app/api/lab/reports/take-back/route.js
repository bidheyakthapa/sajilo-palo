import { apiRoute } from '@/lib/api/route';
import { takeBackReport } from '@/lib/services/lab/takeBackReport';
import { takeBackSchema } from '@/lib/validation/report';

export const POST = apiRoute({
  roles: ['lab'],
  schema: takeBackSchema,
  handler: ({ user, input }) => takeBackReport(user, input.orderId),
});
