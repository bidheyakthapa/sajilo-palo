import { findNextVisit } from '@/lib/repositories/visitRecords';
import { dateInNepal } from '@/lib/time/clock';
import { yearNote } from '@/lib/time/planAhead';

/** What findNextVisit gives, with the year for a visit that is far away. `time` is a Date. */
export async function readNextVisit(db, consultationIds, time) {
  const visit = await findNextVisit(db, consultationIds, time);
  return visit && { ...visit, yearNote: yearNote(visit.startsAt, dateInNepal(time)) };
}
