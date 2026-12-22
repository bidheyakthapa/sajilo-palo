import { apiRoute } from '@/lib/api/route';
import { readCounter } from '@/lib/services/counter/readCounter';

// The lab and the pharmacy join this list when readCounter knows their work.
export const GET = apiRoute({
  roles: ['payment'],
  handler: ({ user }) => readCounter(user),
});
