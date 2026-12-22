import { insertPayment, insertTicketFee } from '@/lib/repositories/payments';
import { hasPriority } from '@/lib/repositories/priorities';
import { findPlaceOfStop } from '@/lib/repositories/stopDetails';
import { changeTicketStatus } from '@/lib/repositories/tickets';
import { describePlace } from '@/lib/services/queue/describePlace';
import { expectChange } from '@/lib/services/queue/expectChange';
import { joinDeskLine, joinDoctorLine } from '@/lib/services/queue/joinLine';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Sends a patient whose visit was just saved to their next line, or home. `plan` comes from
 * planNextSteps, and `sendTo` from findTransfer. Returns the next place in words.
 */
export async function sendPatientOn(db, { stop, plan, sendTo }, time) {
  const { ticketId } = stop;
  const [nextStep] = plan.steps;
  if (nextStep === 'home') {
    expectChange(await changeTicketStatus(db, ticketId, { from: 'active', to: 'done' }));
    return 'home';
  }

  for (const reason of plan.payFor) {
    if (reason === 'ticket') await insertTicketFee(db, { ticketId, clinic: sendTo.clinic });
    else await insertPayment(db, { ticketId, reason });
  }
  const today = dateInNepal(time);
  const isPriority = await hasPriority(db, stop.patientId, today);
  const stopId =
    nextStep === 'payment'
      ? await joinDeskLine(db, { ticketId, kind: 'payment', isPriority }, time)
      : await joinOtherClinic(db, { ticketId, clinic: sendTo.clinic, isPriority }, time);
  return describePlace(await findPlaceOfStop(db, stopId, today));
}

/** With no fee to pay, a patient joins the doctor's line of the other clinic at once. */
function joinOtherClinic(db, { ticketId, clinic, isPriority }, time) {
  const arrival = { kind: 'transfer', arrivedAt: time, appointmentAt: null, isPriority };
  return joinDoctorLine(
    db,
    { ticketId, departmentId: clinic.id, arrival, ownDoctorId: null },
    time,
  );
}
