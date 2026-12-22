import * as hospital from './hospital.js';

const [, NORMAL_DAY] = hospital.DAYS_WITH_BOOKINGS;

function changeFact(name, value) {
  return ({ department, past }) => ({ department, past: { ...past, [name]: value } });
}

function leaveOut(list) {
  return ({ department, past }) => ({ department: { ...department, [list]: [] }, past });
}

// A new hospital has no past visits, so each list holds one usual value.
function knowOnlyUsualValues({ department, past }) {
  const usualValues = {
    visitRatios: [],
    paymentMinutes: [hospital.PAYMENT.average],
    labMinutes: [hospital.LAB.average],
    walkingMinutes: [hospital.WALKING.average],
    minutesAfterAppointment: [hospital.MINUTES_AFTER_APPOINTMENT.average],
  };
  return { department, past: { ...past, ...usualValues } };
}

/**
 * Ways the estimate can be wrong about a day. The options are those of
 * checkPromise: `forget` changes what the estimate is told, and `today` changes
 * the day itself without telling it.
 */
export const limitCases = [
  { name: 'Nothing changed' },
  { name: 'Estimate forgets new walk-ins', forget: changeFact('walkIns', []) },
  { name: 'Estimate forgets new priority patients', forget: changeFact('priorityShare', 0) },
  { name: 'Estimate forgets people who are paying', forget: leaveOut('paying') },
  { name: 'Estimate forgets appointments not here yet', forget: leaveOut('appointments') },
  { name: 'Estimate forgets later lab visits', forget: changeFact('labShare', 0) },
  { name: 'First days, with one usual value per list', forget: knowOnlyUsualValues },
  { name: 'A busy day when a normal one was expected', usualDayType: NORMAL_DAY },
  { name: 'Some doctors are 20% slower or faster today', today: { paceSpread: 0.2 } },
  { name: 'Missed calls are 20% today, not 5%', today: { missedCallShare: 0.2 } },
  { name: 'All visits are 15% longer today', today: { visitLength: 1.15 } },
  {
    name: 'The last three together',
    today: { paceSpread: 0.2, missedCallShare: 0.2, visitLength: 1.15 },
  },
];
