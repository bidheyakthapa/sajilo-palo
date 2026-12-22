/** The hospital's queue rules, kept in one place so they are easy to find and change. */

export const MINUTE = 60 * 1000;

// Who goes next. The admin can change these, so the service passes the saved numbers to
// the functions that need them. The tests and the simulator use these starting values.
export const STARTING_RULES = {
  headStartMinutes: 20,
  lateAfterMinutes: 10,
  placesBackAfterMiss: 2,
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
