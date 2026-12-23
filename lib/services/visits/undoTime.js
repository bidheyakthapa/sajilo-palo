import { now } from '@/lib/time/clock';
import { UNDO_SECONDS } from '@/lib/undoTime';

/** A visit that was saved after this moment can still be taken back, so phones do not show it. */
export function startOfUndoTime() {
  return new Date(now().getTime() - UNDO_SECONDS * 1000);
}
