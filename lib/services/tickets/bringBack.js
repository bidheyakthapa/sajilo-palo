import { findTicket } from '@/lib/repositories/tickets';
import { isDoctorHere } from '@/lib/services/checkIn/doctorAway';
import { rejoinLine } from '@/lib/services/tickets/doctorGone';
import { findAllChoices } from '@/lib/services/tickets/findChoices';

/**
 * A doctor is back, so everyone who needs them and has not chosen another doctor or day yet is in
 * the line again. So are those who can see anyone and found nobody here. Whoever was in this very
 * line comes first. After the end of the day, that is what makes the doctor count as here. Those
 * who wait without a doctor are in everyone's line already.
 * Lock the department first.
 */
export async function bringBack(db, station, time) {
  const { id, departmentId } = station;
  const choices = (await findAllChoices(db, time)).filter(
    ({ stationId, waitingStopId, ...choice }) =>
      waitingStopId === null &&
      (stationId === id || (stationId === null && choice.departmentId === departmentId)),
  );
  const [wereInLine, others] = [
    choices.filter(({ leftStopId }) => leftStopId !== null),
    choices.filter(({ leftStopId }) => leftStopId === null),
  ];
  for (const choice of wereInLine) await rejoin(db, choice, time);
  if (!(await isDoctorHere(db, { doctorId: id, departmentId }, time))) return;
  for (const choice of others) await rejoin(db, choice, time);
}

/**
 * The admin gives a doctor today's work back, by removing leave or saving the days or hours. One
 * who left for today is not here, and presses "I am back" first. Whoever already chose another day
 * keeps it.
 */
export async function bringBackIfHere(db, station, time) {
  const { id, departmentId } = station;
  if (await isDoctorHere(db, { doctorId: id, departmentId }, time)) {
    await bringBack(db, station, time);
  }
}

async function rejoin(db, choice, time) {
  const ticket = await findTicket(db, choice.ticketId);
  await rejoinLine(db, { ticket, choice, ownDoctorId: choice.stationId }, time);
}
