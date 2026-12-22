import { apiRoute } from '@/lib/api/route';
import { prepareCheckIn, takeNumber } from '@/lib/services/checkIn/patientCheckIn';
import { takeNumberSchema } from '@/lib/validation/checkIn';

export const GET = apiRoute({
  roles: ['patient'],
  handler: ({ user, request }) => prepareCheckIn(user, request),
});

export const POST = apiRoute({
  roles: ['patient'],
  schema: takeNumberSchema,
  handler: ({ user, input, request }) => takeNumber(user, input, request),
});
