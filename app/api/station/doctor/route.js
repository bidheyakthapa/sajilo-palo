import { apiRoute } from '@/lib/api/route';
import { readDoctorScreen } from '@/lib/services/doctor/readDoctorScreen';

export const GET = apiRoute({
  roles: ['doctor'],
  handler: ({ user }) => readDoctorScreen(user),
});
