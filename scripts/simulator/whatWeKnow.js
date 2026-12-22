import { createRandom } from '../../lib/algorithms/random.js';
import { drawLength } from './draw.js';
import * as hospital from './hospital.js';
import { drawMinutesAfterAppointment } from './makeDay.js';

const PAST_VISITS = 200;

/**
 * The department as the real system would see it at this moment. It leaves out
 * everything only the future can tell, such as how long each visit will take.
 * @param {object} day The hospital inside playDay
 * @returns {import('../../lib/algorithms/types.js').Department}
 */
export function describeDepartment({ stations, withoutStation, paying, atLab, notArrived, now }) {
  return {
    stations: stations.map((station) => ({
      ...station,
      breaks: station.breaks
        .filter(({ hasBegun, endsAt }) => !hasBegun || endsAt > now)
        .map(({ startsAt, endsAt }) => ({ startsAt, endsAt })),
      currentPatient: describeCurrentPatient(station.currentPatient),
      waiting: station.waiting.map(describeWaitingPatient),
    })),
    waitingWithoutStation: withoutStation.map(describeWaitingPatient),
    paying: [...paying].map((patient) => ({
      arrival: {
        kind: patient.kind,
        arrivedAt: patient.checksInAt,
        appointmentAt: patient.appointmentAt,
        isPriority: patient.isPriority,
      },
      stationId: patient.doctorId,
      predictedMinutes: patient.visits[0].predictedMinutes,
    })),
    atLab: [...atLab].map(([{ isPriority }, { leftDoctorAt, stationId }]) => ({
      leftDoctorAt,
      stationId,
      predictedMinutes: hospital.RETURN_VISIT_MINUTES,
      isPriority,
    })),
    appointments: [...notArrived].map(({ kind, appointmentAt, doctorId, isPriority, visits }) => ({
      kind,
      appointmentAt,
      stationId: doctorId,
      predictedMinutes: visits[0].predictedMinutes,
      isPriority,
    })),
  };
}

function describeCurrentPatient(currentPatient) {
  if (currentPatient === null) return null;
  const { startedAt, predictedMinutes, stop } = currentPatient;
  return { startedAt, predictedMinutes, mayNeedLab: !stop.isLabReturn };
}

function describeWaitingPatient({ id, sortTime, dueAt, canMove, predictedMinutes, stop }) {
  const hasMissed = stop.calls.length > 0;
  return { id, sortTime, dueAt, canMove, predictedMinutes, hasMissed, mayNeedLab: !stop.isLabReturn };
}

/**
 * What the hospital has learned from earlier days. These are other made-up
 * visits, never the ones being tested.
 * @param {{ walkInsPerHour: number }} dayType
 * @param {number} seed
 * @returns {import('../../lib/algorithms/types.js').PastFacts}
 */
export function makePastFacts({ walkInsPerHour }, seed) {
  const random = createRandom(seed);
  const repeat = (draw) => Array.from({ length: PAST_VISITS }, draw);
  return {
    visitRatios: repeat(() => drawLength({ average: 1, spread: hospital.VISIT_SPREAD }, random)),
    paymentMinutes: repeat(() => drawLength(hospital.PAYMENT, random)),
    labMinutes: repeat(() => drawLength(hospital.LAB, random)),
    minutesAfterAppointment: repeat(() => drawMinutesAfterAppointment(random)),
    walkingMinutes: repeat(() => drawLength(hospital.WALKING, random)),
    missedCallShare: hospital.MISSED_CALL_SHARE,
    labShare: hospital.LAB_SHARE,
    priorityShare: hospital.PRIORITY_SHARE,
    walkIns: hospital.HOURLY_SHAPE.map((share, hour) => ({
      startsAt: hospital.OPENS_AT + hour * hospital.HOUR,
      endsAt: hospital.OPENS_AT + (hour + 1) * hospital.HOUR,
      perHour: walkInsPerHour * share,
    })),
    newVisitMinutes: hospital.NEW_VISIT_MINUTES,
    returnVisitMinutes: hospital.RETURN_VISIT_MINUTES,
  };
}
