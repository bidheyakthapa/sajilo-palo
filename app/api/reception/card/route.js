import { apiRoute } from '@/lib/api/route';
import { markCardSeen, takeCardBack } from '@/lib/services/reception/cards';
import { patientSchema } from '@/lib/validation/checkIn';

export const POST = apiRoute({
  roles: ['reception'],
  schema: patientSchema,
  handler: ({ user, input }) => markCardSeen(user, input.patientId),
});

export const DELETE = apiRoute({
  roles: ['reception'],
  schema: patientSchema,
  handler: ({ input }) => takeCardBack(input.patientId),
});
