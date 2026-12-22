/**
 * The shapes of data the algorithms work with.
 * Every time is a number of milliseconds, as given by `date.getTime()`.
 */

/**
 * The queue numbers that the admin can change.
 * @typedef {object} Rules
 * @property {number} headStartMinutes For verified priority, lab returns and transfers
 * @property {number} lateAfterMinutes A booking that comes later than this loses its time
 * @property {number} placesBackAfterMiss How many people go first after a missed call
 */

/**
 * How a patient came to a doctor's line. Decides their place in it.
 * @typedef {object} Arrival
 * @property {'walk_in'|'booking'|'follow_up'|'lab_return'|'transfer'} kind
 * @property {number} arrivedAt When they checked in, their report was attached, or they were transferred
 * @property {number|null} appointmentAt Only for a booking or follow-up
 * @property {boolean} isPriority Reception has verified a priority card
 */

/**
 * One person waiting in a line. A line is an array of these, in the order they
 * joined, because the person who joined first wins when two sort times are equal.
 * @typedef {object} WaitingPatient
 * @property {number} id The stop id
 * @property {number} sortTime The earliest goes first
 * @property {number|null} dueAt From this time on, they go before everyone who is not due
 * @property {number} predictedMinutes How long their visit should take
 * @property {boolean} canMove Another free station may take them. Always true when they
 *   have no station yet
 */

/**
 * A pause counts as a short break.
 * @typedef {object} Break
 * @property {number} startsAt
 * @property {number} endsAt
 */

/**
 * The person who has been called or is being seen.
 * @typedef {object} CurrentPatient
 * @property {number|null} startedAt Empty until the visit starts. Desks have no Start
 *   button, so they give the time of the call
 * @property {number} predictedMinutes
 */

/**
 * A doctor, payment window, lab desk or pharmacy counter.
 * @typedef {object} Station
 * @property {number} id
 * @property {boolean} isOpen False when closed. A station on a break is still open
 * @property {boolean} worksToday
 * @property {number|null} startsAt When a doctor's day starts. Empty for desks
 * @property {number|null} endsAt When a doctor's day ends. Empty for desks
 * @property {boolean} isOnLeave
 * @property {boolean} isOnBookingDuty
 * @property {Break[]} breaks Today's breaks that are happening now or still to come
 * @property {CurrentPatient|null} currentPatient
 * @property {WaitingPatient[]} waiting
 */

export {};
