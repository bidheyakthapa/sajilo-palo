import { MINUTE } from '../../lib/algorithms/rules.js';

/** The imaginary department. Every number here is made up. Times are minutes after midnight. */

export const HOUR = 60 * MINUTE;
export const DOCTOR_IDS = [1, 2, 3];
export const BOOKING_DOCTOR_ID = 1;

export const OPENS_AT = 9 * HOUR;
export const WALK_INS_STOP_AT = 14 * HOUR;
export const DOCTORS_LEAVE_AT = 20 * HOUR;

// Busier in the morning, as in most hospitals. The average is 1.
export const HOURLY_SHAPE = [1.2, 1.3, 1.1, 0.8, 0.6];

export const NEW_VISIT_MINUTES = 10;
export const RETURN_VISIT_MINUTES = 6;
export const VISIT_SPREAD = 0.45;

export const PRIORITY_SHARE = 0.12;
export const LAB_SHARE = 0.25;
export const MISSED_CALL_SHARE = 0.05;
export const NEVER_CAME_SHARE = 0.1;
export const FULL_SLOT_SHARE = 0.8;

export const BOOKING_EVERY_MINUTES = 20;
export const FOLLOW_UP_EVERY_MINUTES = 60;

export const PAYMENT = { average: 5, spread: 0.5 };
export const LAB = { average: 40, spread: 0.3 };
export const WALKING = { average: 1, spread: 0.3 };
export const MINUTES_AFTER_APPOINTMENT = { average: -8, deviation: 9 };

/** Tea, then lunch, one doctor after another. */
export const BREAKS = [
  [{ startsAt: 11 * HOUR, minutes: 10 }, { startsAt: 12 * HOUR, minutes: 30 }],
  [{ startsAt: 11.25 * HOUR, minutes: 10 }, { startsAt: 12.5 * HOUR, minutes: 30 }],
  [{ startsAt: 11.5 * HOUR, minutes: 10 }, { startsAt: 13 * HOUR, minutes: 30 }],
];

// One doctor on booking duty, as in the real system.
export const DAYS_WITH_BOOKINGS = [
  { name: 'Quiet', walkInsPerHour: 5, hasBookings: true },
  { name: 'Normal', walkInsPerHour: 7.5, hasBookings: true },
  { name: 'Busy', walkInsPerHour: 10, hasBookings: true },
];
// Nobody on booking duty, so that every method may use all three doctors. More
// walk-ins come here, to keep the doctors as busy as on the days above.
export const DAYS_WITHOUT_BOOKINGS = [
  { name: 'Quiet', walkInsPerHour: 7, hasBookings: false },
  { name: 'Normal', walkInsPerHour: 9.5, hasBookings: false },
  { name: 'Busy', walkInsPerHour: 12, hasBookings: false },
];
