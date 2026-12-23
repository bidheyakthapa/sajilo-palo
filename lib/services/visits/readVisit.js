import { ApiError } from '@/lib/api/ApiError';
import { getPool } from '@/lib/db/pool';
import { firstName } from '@/lib/firstName';
import { findTicket } from '@/lib/repositories/tickets';
import { findAdvice, findMedicines, findReports } from '@/lib/repositories/visitRecords';
import { describeDose } from '@/lib/services/pharmacy/describeMedicine';
import { describeAdvice } from '@/lib/services/visits/describeAdvice';
import { describeTest } from '@/lib/services/visits/describeTest';
import { readNextVisit } from '@/lib/services/visits/readNextVisit';
import { now } from '@/lib/time/clock';
import { startOfUndoTime } from '@/lib/undoTime';

/**
 * The summary of one visit for the patient's phone. Nobody can read a visit of another account.
 * `advice` is null while the doctor can still take the visit back, or has not seen the patient.
 */
export async function readVisit({ accountId }, ticketId) {
  const db = getPool();
  const ticket = await findTicket(db, ticketId);
  if (ticket?.accountId !== accountId) {
    throw new ApiError(404, 'not_found', 'We could not find this visit.');
  }

  const saved = await findAdvice(db, ticketId, startOfUndoTime(now()));
  const consultationIds = saved.map(({ id }) => id);
  return {
    id: ticket.id,
    patientName: firstName(ticket.patientName),
    visitDate: ticket.visitDate,
    advice: saved.length > 0 ? describeAdvice(saved.map(({ summary }) => summary)) : null,
    medicines: (await findMedicines(db, consultationIds)).map(toMedicine),
    reports: (await findReports(db, consultationIds)).map(describeTest),
    nextVisit: await readNextVisit(db, consultationIds, now()),
  };
}

function toMedicine(medicine) {
  const { id, name, morning, day, night, isGiven } = medicine;
  return { id, name, morning, day, night, isGiven, dose: describeDose(medicine) };
}
