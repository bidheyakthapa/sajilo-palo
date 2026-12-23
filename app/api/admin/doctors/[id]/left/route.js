import { apiRoute } from '@/lib/api/route';
import { letDoctorGo } from '@/lib/services/admin/doctors/letDoctorGo';
import { doctorLeavesSchema } from '@/lib/validation/admin/doctor';

export const POST = apiRoute({
  roles: ['admin'],
  schema: doctorLeavesSchema,
  handler: ({ input }) => letDoctorGo(input),
});
