export const SENIOR_AGE = 60;

/** The small text under a name at reception, such as 'Medicine, booked. Seen sooner'. */
export function describeVisit(visit) {
  return [describeWhy(visit), describeProgress(visit), describeCard(visit)]
    .filter((part) => part !== null)
    .join('. ');
}

function describeWhy({ kind, departmentName, doctorName, isDoctorAway }) {
  if (!departmentName) return 'No visit today';
  if (kind === 'booking') {
    return `${departmentName}, booked${isDoctorAway ? '. No doctor is here at that time' : ''}`;
  }
  if (isDoctorAway) return `Follow-up. ${doctorName} is away today`;
  if (kind === 'follow_up') return `${doctorName}, follow-up`;
  return departmentName;
}

function describeProgress({ kind, isLate, isDoctorAway, ticketStatus }) {
  if (ticketStatus === 'missed') return 'Missed their turn';
  if (ticketStatus === 'done') return 'Finished';
  if (ticketStatus === 'waiting_report') return 'Waiting for a report';
  // Without a doctor there is no line to join, so being late does not matter.
  if (!isLate || isDoctorAway) return null;
  return kind === 'booking' ? 'Late, so joins the walk-in line' : 'Late, so loses the booked time';
}

function describeCard({ hasPriority, age }) {
  if (hasPriority) return 'Seen sooner';
  return age >= SENIOR_AGE ? 'Card not seen yet' : null;
}
