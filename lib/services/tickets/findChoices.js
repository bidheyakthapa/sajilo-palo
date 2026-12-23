import * as choices from '@/lib/repositories/choices';
import { findDoctorsHere } from '@/lib/services/checkIn/doctorAway';

/*
 * Who has to choose another doctor or another day now. Someone who waits without a doctor is one
 * of them only while nobody of the clinic is here. It is asked again each time, so it does not
 * matter why the last doctor went: a button, the end of the day, or a change by the admin.
 */

/** Everyone who has to choose, for reception. The fields are described in repositories/choices. */
export async function findAllChoices(db, time) {
  const found = [];
  for (const choice of await choices.findAllChoices(db)) {
    if (await mustChoose(db, choice, time)) found.push(choice);
  }
  return found;
}

/** The choice that one patient has, or null. */
export async function findChoice(db, ticketId, time) {
  const choice = await choices.findChoice(db, ticketId);
  return choice && (await mustChoose(db, choice, time)) ? choice : null;
}

async function mustChoose(db, { waitingStopId, departmentId }, time) {
  return waitingStopId === null || (await findDoctorsHere(db, departmentId, time)).length === 0;
}
