import { apiRoute } from '@/lib/api/route';
import { settlePayment } from '@/lib/services/counter/payment';
import { paymentSchema } from '@/lib/validation/station';

export const POST = apiRoute({
  roles: ['payment'],
  schema: paymentSchema,
  handler: ({ user, input }) => settlePayment(user, input),
});
