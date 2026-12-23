import { apiRoute } from '@/lib/api/route';
import { readToday } from '@/lib/services/admin/today/readToday';

export const GET = apiRoute({ roles: ['admin'], handler: () => readToday() });
