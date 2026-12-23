import { countChangedVisits } from '@/lib/algorithms/bookedVisits';
import { bookingDoctorOn } from '@/lib/algorithms/bookingDoctor';
import { countOf } from '@/lib/services/admin/askFirst';
import { WEEKDAYS } from '@/lib/time/weekdays';

/*
 * What a change to one doctor means for others, in the words of the question to the admin.
 */

/** What happens to the visits that are booked. The arguments are those of countChangedVisits. */
export function describeVisits(visits, before, after) {
  const { lost, otherDoctor, inBreak } = countChangedVisits(visits, before, after);
  const sentences = [];
  if (lost > 0) {
    const each = lost === 1 ? 'The patient is' : 'The patients are';
    const lose = lost === 1 ? 'loses its time' : 'lose their time';
    sentences.push(`${countOf(lost, 'booked visit')} ${lose}. ${each} asked to pick another day.`);
  }
  if (otherDoctor > 0) {
    const keep = otherDoctor === 1 ? 'keeps its time' : 'keep their time';
    sentences.push(`${countOf(otherDoctor, 'booking')} ${keep}, with another doctor.`);
  }
  if (inBreak > 0) {
    const fall = inBreak === 1 ? 'falls' : 'fall';
    const each = inBreak === 1 ? 'The patient is' : 'The patients are';
    sentences.push(
      `${countOf(inBreak, 'booked visit')} ${fall} in a break. ${each} seen after it.`,
    );
  }
  return sentences;
}

/** What happens to the people in the line when a doctor stops working today. */
export function describeLine({ name, waitingCount, isWithPatient, hasOtherDoctor }) {
  const count = waitingCount + (isWithPatient ? 1 : 0);
  if (count === 0) return [];

  const others = hasOtherDoctor
    ? 'Most move to another doctor.'
    : 'No other doctor is at work, so they are asked to come on another day.';
  const line =
    count === 1 && isWithPatient
      ? `1 patient is with ${name} now.`
      : `${countOf(count, 'patient')} ${count === 1 ? 'is' : 'are'} in the line of ${name} now.`;
  return [
    `${line} ${others}`,
    ...(count > 1 && isWithPatient ? [`This includes the patient who is with ${name} now.`] : []),
    ...(hasOtherDoctor
      ? [
          'Follow-ups and people back from the lab are asked to choose another doctor or another day.',
        ]
      : []),
  ];
}

/** What happens to the people in the line when today's hours or breaks change. */
export function describeNewHours({ name, waitingCount }) {
  if (waitingCount === 0) return [];
  const verb = waitingCount === 1 ? 'waits' : 'wait';
  const line = `${countOf(waitingCount, 'patient')} ${verb} for ${name} now.`;
  return [`${line} They keep their place, but the wait can change.`];
}

/**
 * The weekdays on which a doctor takes bookings but will no longer work here, with whoever takes
 * them over: { weekday, stationId, doctorName }. The last two are null when nobody works that day.
 * `after` is every doctor of the department after the change.
 */
export function findDutyToHandOver(duty, doctorId, after) {
  return duty
    .filter(({ stationId }) => stationId === doctorId)
    .filter(({ weekday }) => !findDay(after, doctorId, weekday))
    .map(({ departmentId, weekday }) => {
      const stationId = bookingDoctorOn(after, doctorId, { weekday });
      const doctorName = after.find(({ id }) => id === stationId)?.name ?? null;
      return { departmentId, weekday, stationId, doctorName };
    });
}

export function describeDuty(handedOver) {
  return handedOver.map(({ weekday, doctorName }) => {
    const day = WEEKDAYS[weekday];
    return doctorName
      ? `${doctorName} takes the bookings on ${day} from now on.`
      : `Nobody can book on ${day} any more, because no other doctor works then.`;
  });
}

function findDay(plans, doctorId, weekday) {
  return plans.find(({ id }) => id === doctorId)?.days.find((day) => day.weekday === weekday);
}
