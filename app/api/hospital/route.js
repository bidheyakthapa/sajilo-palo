import { apiRoute } from '@/lib/api/route';
import { readHospital } from '@/lib/services/hospital/readHospital';

export const GET = apiRoute({ roles: ['patient'], handler: () => readHospital() });
