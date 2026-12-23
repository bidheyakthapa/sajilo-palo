import { apiRoute } from '@/lib/api/route';
import { saveDoctor } from '@/lib/services/admin/doctors/saveDoctor';
import { saveDoctorSchema } from '@/lib/validation/admin/doctor';

export const POST = apiRoute({
  roles: ['admin'],
  schema: saveDoctorSchema,
  handler: ({ input }) => saveDoctor(input),
});
