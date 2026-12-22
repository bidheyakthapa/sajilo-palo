import { apiRoute } from '@/lib/api/route';
import { checkInAtReception } from '@/lib/services/reception/checkInAtReception';
import { receptionCheckInSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['reception'],
  schema: receptionCheckInSchema,
  handler: ({ user, input }) => checkInAtReception(user, input),
});
