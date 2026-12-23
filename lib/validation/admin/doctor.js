import { z } from 'zod';
import { toMinutes } from '@/lib/algorithms/bookedVisits';
import { addressIdSchema, idSchema } from '@/lib/validation/id';
import { cleanText } from '@/lib/validation/person';
import {
  agreedToField,
  choiceField,
  nameField,
  pinField,
  staffNoField,
  versionField,
  weekdayField,
} from '@/lib/validation/admin/fields';

const EARLIEST = '07:00';
const LATEST = '18:30';
const CLOCK = /^([01]\d|2[0-3]):[0-5]\d$/;
const MOST_BREAKS = 6;

/** The times to choose from, every half hour. After 18:30, '7:00' could mean morning or evening. */
export const WORKING_TIMES = listTimes(30);
export const BREAK_TIMES = listTimes(15);
export const BREAK_LENGTHS = [5, 10, 15, 20, 30, 45, 60, 90];

function listTimes(step) {
  const times = [];
  for (let time = toMinutes(EARLIEST); time <= toMinutes(LATEST); time += step) {
    const [hours, minutes] = [Math.floor(time / 60), time % 60];
    times.push(`${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`);
  }
  return times;
}

function clockField(message) {
  return z
    .string(message)
    .regex(CLOCK, message)
    .refine(
      (clock) => EARLIEST <= clock && clock <= LATEST,
      'Choose a time from 7:00 in the morning to 6:30 in the evening.',
    );
}

const daySchema = z
  .object(
    {
      weekday: weekdayField,
      roomId: idSchema('Choose a room.'),
      startsAt: clockField('Choose when the day starts.'),
      endsAt: clockField('Choose when the day ends.'),
    },
    'Check the working days.',
  )
  .refine(({ startsAt, endsAt }) => startsAt < endsAt, {
    path: ['endsAt'],
    message: 'The day must end after it starts.',
  });

const breakSchema = z.object(
  {
    label: z
      .string('Name the break, such as Tea.')
      .overwrite(cleanText)
      .max(30, 'This name is too long.')
      // Without a letter or number it would look empty.
      .regex(/[\p{L}\p{N}]/u, 'Name the break, such as Tea.'),
    startsAt: clockField('Choose when the break starts.'),
    minutes: choiceField(BREAK_LENGTHS, 'Choose how long the break is.'),
  },
  'Check the breaks.',
);

const plan = {
  name: nameField,
  departmentId: idSchema('Choose a department.'),
  days: z
    .array(daySchema, 'Choose the working days.')
    .min(1, 'Choose at least one working day.')
    .refine(hasEachDayOnce, 'Choose each day only once.'),
  breaks: z.array(breakSchema, 'Check the breaks.').max(MOST_BREAKS, 'These are too many breaks.'),
};

export const addDoctorSchema = z
  .object({ ...plan, staffNo: staffNoField, pin: pinField })
  .superRefine(checkBreaks);

export const saveDoctorSchema = z
  .object({
    ...plan,
    id: addressIdSchema('We could not find this doctor.'),
    version: versionField,
    agreedTo: agreedToField,
  })
  .superRefine(checkBreaks);

export const doctorLeavesSchema = z.object({
  id: addressIdSchema('We could not find this doctor.'),
  agreedTo: agreedToField,
});

export const addLeaveSchema = doctorLeavesSchema
  .extend({
    fromDate: z.iso.date('Choose the first day of the leave.'),
    toDate: z.iso.date('Choose the last day of the leave.'),
  })
  .refine(({ fromDate, toDate }) => fromDate <= toDate, {
    path: ['toDate'],
    message: 'The last day must not be before the first.',
  });

export const removeLeaveSchema = z.object({
  id: addressIdSchema('We could not find this doctor.'),
  leaveId: addressIdSchema('We could not find this leave.'),
});

function hasEachDayOnce(days) {
  return new Set(days.map(({ weekday }) => weekday)).size === days.length;
}

/** A break that touches another one, or that lies outside every working day, is a mistake. */
function checkBreaks({ days, breaks }, context) {
  if (days.length === 0) return; // the missing days are the only message that helps
  const times = breaks.map(({ startsAt, minutes }) => {
    const start = toMinutes(startsAt);
    return { start, end: start + minutes };
  });
  times.forEach(({ start, end }, index) => {
    const report = (message) =>
      context.addIssue({ code: 'custom', path: ['breaks', index, 'startsAt'], message });
    const isInADay = days.some(
      (day) => toMinutes(day.startsAt) <= start && end <= toMinutes(day.endsAt),
    );
    if (!isInADay) report('No working day includes this break.');
    if (times.slice(0, index).some((other) => start < other.end && other.start < end)) {
      report('Two breaks are at the same time.');
    }
  });
}
