import { cancelLineOfStation, freeLineOfDoctor } from '@/lib/repositories/doctorLeaves';
import { returnCalledPatient } from '@/lib/repositories/stopChanges';
import { moveLineAway } from '@/lib/services/queue/moveLine';

/**
 * Empties the line of a doctor who stops working today because the admin said so. The patient who
 * is with them goes back in the line first, because the doctor may never finish that visit.
 * Everyone who can see another doctor moves to one. Follow-ups, and patients who come back with a
 * report, leave the line and choose another doctor or another day.
 * Lock the department and save the change first, so that nobody moves back to this doctor.
 */
export async function sendLineAway(db, station, time) {
  await returnCalledPatient(db, station.id);
  await freeLineOfDoctor(db, station.id);
  await moveLineAway(db, station, time);
  await cancelLineOfStation(db, station.id);
}
