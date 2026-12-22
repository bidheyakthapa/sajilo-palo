import { apiRoute } from '@/lib/api/route';
import { takeSample } from '@/lib/services/lab/takeSample';
import { sampleSchema } from '@/lib/validation/report';

export const POST = apiRoute({
  roles: ['lab'],
  schema: sampleSchema,
  handler: ({ user, input }) => takeSample(user, input),
});
