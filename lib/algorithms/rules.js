/** The hospital's queue rules, kept in one place so they are easy to find and change. */

export const MINUTE = 60 * 1000;

// Who goes next. The admin can change these, so the service passes the saved numbers to
// the functions that need them. The tests and the simulator use these starting values.
export const STARTING_RULES = {
  headStartMinutes: 20,
  lateAfterMinutes: 10,
  placesBackAfterMiss: 2,
  minutesToCome: 2,
};

// Predicting visit length
export const DEFAULT_VISIT_MINUTES = { new: 10, followUp: 6, payment: 3, lab: 5, pharmacy: 4 };
export const RECENT_VISITS_TO_USE = 30;
export const FEWEST_VISITS_TO_AVERAGE = 10;
export const FEWEST_VISITS_FOR_FOREST = 300;
export const SHORTEST_REAL_VISIT = 1;
export const LONGEST_REAL_VISIT = 60;

// A visit that runs over its prediction still needs a little more time
export const FEWEST_MINUTES_LEFT = 2;

// Waiting time: how often the day is played, and which part of the results is shown
export const TIMES_TO_PLAY = 1000;
export const SHARE_BEFORE_RANGE = 0.1;
export const SHARE_BEFORE_RANGE_ENDS = 0.9;
export const ROUND_TO_MINUTES = 5;

// What usually happens, learned from the days before today
export const DAYS_TO_LEARN_FROM = 28;
export const FEWEST_PAST_CASES = 20;
export const FEWEST_DAYS_FOR_WALK_INS = 5;
// Longer ones are left out. Someone forgot to press a button, or left and came back
export const LONGEST_REAL_WALK = 10;
export const LONGEST_REAL_PAYMENT = 60;
export const LONGEST_REAL_LAB = 240;

// Made up, and used until there are enough real cases
export const STARTING_FACTS = {
  paymentMinutes: [2, 3, 4, 5, 5, 6, 7, 8],
  labMinutes: [25, 30, 35, 40, 40, 45, 50, 60],
  walkingMinutes: [0.5, 1, 1, 1.5],
  // Early is below 0. Infinity is someone who never comes, 1 in 10
  minutesAfterAppointment: [-20, -15, -12, -10, -8, -6, -4, 0, 5, Infinity],
  missedCallShare: 0.05,
  labShare: 0.25,
  priorityShare: 0.1,
};

// A range that a patient already sees stays while it still holds this share of the plays
export const SHARE_TO_KEEP_RANGE = 0.7;
