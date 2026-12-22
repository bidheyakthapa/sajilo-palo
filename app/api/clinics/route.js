import { apiRoute } from '@/lib/api/route';
import { listClinics } from '@/lib/services/checkIn/walkIns';

export const GET = apiRoute({
  roles: ['patient', 'reception'],
  handler: () => listClinics(),
});
