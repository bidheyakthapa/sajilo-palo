import { findDuePayments } from '@/lib/repositories/payments';
import { findStation } from '@/lib/repositories/stations';
import { findTicket } from '@/lib/repositories/tickets';
import { findDoctorsHere } from '@/lib/services/checkIn/doctorAway';
import { findNeededDoctor } from '@/lib/services/checkIn/joinDoctorAfterCheckIn';
import { findTicketFee } from '@/lib/services/counter/describePayments';

/**
 * What the clerk should tell a called patient before taking the fee, when nobody can see them
 * today. Otherwise null. They may still pay, and then they choose what they want. That costs
 * nothing more, because it is not their fault that the doctor left.
 */
export async function describeNoDoctorLeft(db, { ticketId, code }, time) {
  const fee = findTicketFee(await findDuePayments(db, [ticketId]));
  if (!fee) return null;

  const { departmentId, departmentName } = fee;
  const idsHere = await findDoctorsHere(db, departmentId, time);
  if (idsHere.length === 0) {
    return `No doctor is left in ${departmentName} today. If ${code} pays now, they choose another day, and that visit is free.`;
  }

  const ticket = await findTicket(db, ticketId);
  // In a second clinic, that a doctor sent them to, anyone can see them.
  const doctorId = departmentId === ticket.departmentId ? findNeededDoctor(ticket) : null;
  if (doctorId === null || idsHere.includes(doctorId)) return null;
  const { name } = await findStation(db, doctorId);
  return `${name} has gone home. If ${code} pays now, they choose another doctor today or another day, and pay nothing more.`;
}
