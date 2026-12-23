import { findSettings } from '@/lib/repositories/settings';

/** The hospital's saved numbers, in the shape that the queue rules in lib/algorithms take. */
export async function readQueueRules(db) {
  const settings = await findSettings(db);
  return {
    headStartMinutes: Number(settings.head_start_minutes),
    lateAfterMinutes: Number(settings.late_after_minutes),
    placesBackAfterMiss: Number(settings.places_back_after_miss),
    minutesToCome: Number(settings.wait_for_called_minutes),
  };
}
