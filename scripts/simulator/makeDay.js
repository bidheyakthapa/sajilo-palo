import { createRandom } from '../../lib/algorithms/random.js';
import { drawMinutesToNextArrival } from '../../lib/algorithms/randomPicks.js';
import { MINUTE } from '../../lib/algorithms/rules.js';
import { drawAround, drawLength } from './draw.js';
import * as hospital from './hospital.js';
import { makeSeed } from './makeSeed.js';

/**
 * One made-up patient. All their luck is drawn before the day starts, so every
 * method is tested on exactly the same people.
 * @typedef {object} MadeUpPatient
 * @property {number} id
 * @property {'walk_in'|'booking'|'follow_up'} kind
 * @property {number} checksInAt Infinity when they never come
 * @property {number|null} appointmentAt
 * @property {number|null} doctorId
 * @property {boolean} isPriority
 * @property {number} paymentMinutes
 * @property {number|null} labMinutes Empty when they need no test
 * @property {{ predictedMinutes: number, minutes: number, walkingMinutes: number,
 *   missedCalls: number }[]} visits The second one is after the lab
 */

/**
 * @param {{ walkInsPerHour: number, hasBookings: boolean }} dayType
 * @param {number} seed
 * @param {number} dayNumber
 * @param {{ visitLength?: number, paceSpread?: number, missedCallShare?: number }} [today]
 *   How today differs from other days. A `visitLength` of 1.15 makes every visit 15%
 *   longer. With a `paceSpread` above 0, some doctors are slow or fast all day
 * @returns {{ patients: MadeUpPatient[], paces: number[], hasBookings: boolean }}
 */
export function makeDay(dayType, seed, dayNumber, today = {}) {
  const { visitLength = 1, paceSpread = 0, missedCallShare = hospital.MISSED_CALL_SHARE } = today;
  const random = createRandom(makeSeed(seed, dayType.name, dayNumber, 'day'));
  const people = [...makeWalkIns(dayType, random), ...makeAppointments(dayType, random)];
  const paces = hospital.DOCTOR_IDS.map(() =>
    drawLength({ average: visitLength, spread: paceSpread }, random),
  );
  return {
    hasBookings: dayType.hasBookings,
    paces,
    patients: people.map((person, index) => ({
      id: index + 1,
      ...person,
      ...drawLuck(person, missedCallShare, random),
    })),
  };
}

function makeWalkIns({ walkInsPerHour }, random) {
  return hospital.HOURLY_SHAPE.flatMap((share, hour) => {
    const walkIns = [];
    let checksInAt = hospital.OPENS_AT + hour * hospital.HOUR;
    const endsAt = checksInAt + hospital.HOUR;
    while (true) {
      checksInAt += drawMinutesToNextArrival(walkInsPerHour * share, random) * MINUTE;
      if (checksInAt >= endsAt) return walkIns;
      walkIns.push({ kind: 'walk_in', checksInAt, appointmentAt: null, doctorId: null });
    }
  });
}

function makeAppointments({ hasBookings }, random) {
  return hospital.DOCTOR_IDS.flatMap((doctorId) => {
    const takesBookings = hasBookings && doctorId === hospital.BOOKING_DOCTOR_ID;
    const kind = takesBookings ? 'booking' : 'follow_up';
    const step = takesBookings ? hospital.BOOKING_EVERY_MINUTES : hospital.FOLLOW_UP_EVERY_MINUTES;

    const appointments = [];
    let appointmentAt = hospital.OPENS_AT + step * MINUTE;
    for (; appointmentAt < hospital.WALK_INS_STOP_AT; appointmentAt += step * MINUTE) {
      if (isInBreak(doctorId, appointmentAt) || random() >= hospital.FULL_SLOT_SHARE) continue;
      const checksInAt = appointmentAt + drawMinutesAfterAppointment(random) * MINUTE;
      appointments.push({ kind, checksInAt, appointmentAt, doctorId });
    }
    return appointments;
  });
}

function isInBreak(doctorId, time) {
  const breaks = hospital.BREAKS[hospital.DOCTOR_IDS.indexOf(doctorId)];
  return breaks.some(({ startsAt, minutes }) => time >= startsAt && time < startsAt + minutes * MINUTE);
}

/** Infinity means that they never came. */
export function drawMinutesAfterAppointment(random) {
  if (random() < hospital.NEVER_CAME_SHARE) return Infinity;
  return drawAround(hospital.MINUTES_AFTER_APPOINTMENT, random);
}

function drawLuck({ kind }, missedCallShare, random) {
  const isNew = kind !== 'follow_up';
  const firstMinutes = isNew ? hospital.NEW_VISIT_MINUTES : hospital.RETURN_VISIT_MINUTES;
  return {
    isPriority: random() < hospital.PRIORITY_SHARE,
    paymentMinutes: isNew ? drawLength(hospital.PAYMENT, random) : 0,
    labMinutes: random() < hospital.LAB_SHARE ? drawLength(hospital.LAB, random) : null,
    visits: [firstMinutes, hospital.RETURN_VISIT_MINUTES].map((minutes) =>
      drawVisit(minutes, missedCallShare, random),
    ),
  };
}

function drawVisit(predictedMinutes, missedCallShare, random) {
  const missesFirst = random() < missedCallShare;
  const missesSecond = random() < missedCallShare;
  return {
    predictedMinutes,
    minutes: drawLength({ average: predictedMinutes, spread: hospital.VISIT_SPREAD }, random),
    walkingMinutes: drawLength(hospital.WALKING, random),
    missedCalls: missesFirst ? 1 + Number(missesSecond) : 0,
  };
}
