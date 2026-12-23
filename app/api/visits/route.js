import { apiRoute } from '@/lib/api/route';
import { listVisits } from '@/lib/services/visits/listVisits';

export const GET = apiRoute({ roles: ['patient'], handler: ({ user }) => listVisits(user) });
