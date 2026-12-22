import { apiRoute } from '@/lib/api/route';
import { cancelAppointment } from '@/lib/services/booking/ownAppointment';
import { visitSchema } from '@/lib/validation/booking';

export const POST = apiRoute({
  roles: ['patient'],
  schema: visitSchema,
  handler: ({ user, input }) => cancelAppointment(user, input.id),
});
