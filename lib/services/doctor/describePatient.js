import { ageOf } from '@/lib/time/age';
import { formatTime } from '@/lib/time/clock';

const CARDS = { senior: 'Senior citizen', disability: 'Disability card' };

/** Someone in a doctor's line, as the screen shows them. `patient` is from findPatientsOfStops. */
export function describePatient(patient) {
  const { stopId, patientId, code, name, birthYear } = patient;
  return {
    stopId,
    patientId,
    code,
    name,
    age: ageOf(birthYear),
    visitType: describeVisitType(patient),
  };
}

/** Why they came, and their card. A new patient with a card shows only the card. */
export function describeVisitType(patient) {
  const reason = describeReason(patient);
  const card = CARDS[patient.cardKind];
  if (!card) return reason ?? 'New patient';
  return reason ? `${reason}, ${card.toLowerCase()}` : card;
}

function describeReason({ kind, isBack, sentFrom, appointmentAt }) {
  if (isBack) return 'Back with a report';
  if (sentFrom) return `Sent from ${sentFrom}`;
  if (kind === 'follow_up') return 'Follow-up';
  return kind === 'booking' ? `Booked for ${formatTime(appointmentAt)}` : null;
}
