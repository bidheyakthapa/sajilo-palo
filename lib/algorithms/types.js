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
 * @property {number} minutesToCome How long a called patient has before the next one is called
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
 * What the waiting time also needs to know about a waiting or current patient.
 * @typedef {object} WaitingTimeDetails
 * @property {boolean} [hasMissed] They already missed one call
 * @property {boolean} [mayNeedLab] True for a visit that can end in a lab test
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

/**
 * Someone who has checked in but is not in a doctor's line yet, because they are paying.
 * @typedef {object} PayingPatient
 * @property {Arrival} arrival
 * @property {number|null} stationId Their own doctor. Empty when any doctor will do
 * @property {number} predictedMinutes
 */

/**
 * Someone at the lab, who will come back to the same doctor today.
 * @typedef {object} LabPatient
 * @property {number} leftDoctorAt
 * @property {number} stationId
 * @property {number} predictedMinutes
 * @property {boolean} isPriority
 */

/**
 * An appointment today whose patient has not checked in yet.
 * @typedef {object} ExpectedAppointment
 * @property {'booking'|'follow_up'} kind
 * @property {number} appointmentAt
 * @property {number} stationId
 * @property {number} predictedMinutes
 * @property {boolean} isPriority
 */

/**
 * Everything the waiting time needs to know about a department right now.
 * @typedef {object} Department
 * @property {Station[]} stations
 * @property {WaitingPatient[]} waitingWithoutStation
 * @property {PayingPatient[]} paying
 * @property {LabPatient[]} atLab
 * @property {ExpectedAppointment[]} appointments
 * @property {Rules} [rules] The hospital's settings. Without them, the starting rules count
 */

/**
 * What usually happens in this department, taken from past days. On the first days
 * there is no past, so `paymentMinutes`, `labMinutes`, `walkingMinutes` and
 * `minutesAfterAppointment` must then hold one usual value each. Empty ones are
 * refused. `visitRatios` and `walkIns` may be empty.
 * @typedef {object} PastFacts
 * @property {number[]} visitRatios Real minutes divided by predicted minutes, one per past visit
 * @property {number[]} paymentMinutes From check-in to joining the doctor's line
 * @property {number[]} labMinutes From leaving the doctor to coming back with the report
 * @property {number[]} minutesAfterAppointment When patients checked in, compared with their
 *   appointment. Early is below 0. Infinity for those who never came
 * @property {number[]} walkingMinutes From the call to the start of the visit
 * @property {number} missedCallShare Between 0 and 1
 * @property {number} labShare Share of visits that end in a same-day lab test
 * @property {number} priorityShare Share of walk-ins with a verified priority card
 * @property {{ startsAt: number, endsAt: number, perHour: number }[]} walkIns The usual
 *   number of new walk-ins, hour by hour, for today
 * @property {number} newVisitMinutes
 * @property {number} returnVisitMinutes A visit after the lab
 */

export {};
