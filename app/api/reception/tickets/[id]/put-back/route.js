import { apiRoute } from '@/lib/api/route';
import { putBack } from '@/lib/services/reception/putBack';
import { ticketSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['reception'],
  schema: ticketSchema,
  handler: ({ input }) => putBack(input.id),
});
