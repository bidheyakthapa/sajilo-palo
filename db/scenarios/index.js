import { fillBusyDay } from '@/db/scenarios/busy-day';
import { fillLeastWork } from '@/db/scenarios/least-work';

/** The names that `npm run db:scenario` accepts. Each function starts from the seeded hospital. */
export const SCENARIOS = {
  // Everyone is at work and nobody has checked in, just as the seed leaves it.
  'empty-day': async () => {},
  'busy-day': fillBusyDay,
  'least-work': fillLeastWork,
};
