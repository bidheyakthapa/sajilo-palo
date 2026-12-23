import { apiRoute } from '@/lib/api/route';
import { readSetup, saveSetup } from '@/lib/services/admin/setup/setup';
import { setupSchema } from '@/lib/validation/admin/setup';

export const GET = apiRoute({ roles: ['admin'], handler: () => readSetup() });

export const POST = apiRoute({
  roles: ['admin'],
  schema: setupSchema,
  handler: ({ input }) => saveSetup(input),
});
