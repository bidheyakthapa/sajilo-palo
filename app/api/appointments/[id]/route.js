import { apiRoute } from '@/lib/api/route';
import { readAppointment } from '@/lib/services/booking/ownAppointment';
import { visitSchema } from '@/lib/validation/visit';

export const GET = apiRoute({
  roles: ['patient'],
  schema: visitSchema,
  handler: ({ user, input }) => readAppointment(user, input.id),
});
