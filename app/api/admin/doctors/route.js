import { apiRoute } from '@/lib/api/route';
import { addDoctor } from '@/lib/services/admin/doctors/addDoctor';
import { listDoctors } from '@/lib/services/admin/doctors/listDoctors';
import { addDoctorSchema } from '@/lib/validation/admin/doctor';

export const GET = apiRoute({ roles: ['admin'], handler: () => listDoctors() });

export const POST = apiRoute({
  roles: ['admin'],
  schema: addDoctorSchema,
  handler: ({ input }) => addDoctor(input),
});
