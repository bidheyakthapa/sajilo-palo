/** A department with nobody expected. Give only the parts that matter to the test. */
export function makeDepartment(details) {
  return { stations: [], waitingWithoutStation: [], paying: [], atLab: [], appointments: [], ...details };
}

/** Past facts with no surprises: visits take as long as predicted, and nobody new comes. */
export function makePast(details) {
  return {
    visitRatios: [],
    paymentMinutes: [5],
    labMinutes: [30],
    minutesAfterAppointment: [0],
    walkingMinutes: [1],
    missedCallShare: 0,
    labShare: 0,
    priorityShare: 0,
    walkIns: [],
    newVisitMinutes: 10,
    returnVisitMinutes: 6,
    ...details,
  };
}

/** Past visits that all took exactly as long as predicted, so one play is easy to work out by hand. */
export const alwaysAsPredicted = Array(20).fill(1);
