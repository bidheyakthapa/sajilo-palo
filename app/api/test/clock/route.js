import { z } from 'zod';
import { ApiError } from '@/lib/api/ApiError';
import { ANYONE, apiRoute } from '@/lib/api/route';
import { now } from '@/lib/time/clock';
import { setClock } from '@/lib/time/demoClock';

const schema = z.object({
  time: z.iso.datetime({ offset: true, error: 'Send a time such as 2026-12-22T11:00:00+05:45' }),
  speed: z.number('Send a speed from 0 to 100.').min(0).max(100).optional(),
});

const moveTime = apiRoute({
  roles: ANYONE,
  schema,
  handler: ({ input }) => {
    setClock(new Date(input.time), input.speed);
    return { now: now() };
  },
});

const refuse = apiRoute({
  roles: ANYONE,
  handler: () => {
    throw new ApiError(404, 'not_found', 'This page does not exist.');
  },
});

/**
 * Sets the clock, so a test or the demo can jump to any time of day, and make time pass faster.
 * It never works in a production build.
 */
export function POST(request, context) {
  const isAllowed =
    process.env.ALLOW_TEST_CLOCK === 'true' && process.env.NODE_ENV !== 'production';
  return isAllowed ? moveTime(request, context) : refuse(request, context);
}
