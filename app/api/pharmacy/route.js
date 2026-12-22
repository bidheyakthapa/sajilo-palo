import { apiRoute } from '@/lib/api/route';
import { giveMedicine } from '@/lib/services/pharmacy/giveMedicine';
import { giveMedicineSchema } from '@/lib/validation/pharmacy';

export const POST = apiRoute({
  roles: ['pharmacy'],
  schema: giveMedicineSchema,
  handler: ({ user, input }) => giveMedicine(user, input),
});
