import { apiRoute } from '@/lib/api/route';
import { moveAppointment } from '@/lib/services/booking/ownAppointment';
import { changeTimeSchema } from '@/lib/validation/booking';

export const POST = apiRoute({
  roles: ['patient'],
  schema: changeTimeSchema,
  handler: ({ user, input }) => moveAppointment(user, input),
});
