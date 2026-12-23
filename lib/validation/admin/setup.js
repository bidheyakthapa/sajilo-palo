import { z } from 'zod';
import { idSchema } from '@/lib/validation/id';
import { choiceField, numberField, versionField } from '@/lib/validation/admin/fields';

const HIGHEST_FEE = 10_000;
const MOST_BOOKINGS = 100;

/** The hospital's rules, with the values that make sense for each. The keys are in `settings`. */
export const HOSPITAL_RULES = [
  {
    key: 'head_start_minutes',
    label: 'Seniors and people with disabilities get a head start of',
    unit: 'min',
    choices: [0, 5, 10, 15, 20, 30, 45, 60],
  },
  {
    key: 'late_after_minutes',
    label: 'A booked patient is late after',
    unit: 'min',
    choices: [5, 10, 15, 20, 30],
  },
  {
    key: 'pause_minutes',
    label: 'A doctor can pause for up to',
    unit: 'min',
    choices: [5, 10, 15],
  },
  {
    key: 'free_follow_up_days',
    label: 'Come back free for',
    unit: 'days',
    choices: [0, 3, 7, 14, 30],
  },
  {
    key: 'wait_for_called_minutes',
    label: 'Wait for a called patient for',
    unit: 'min',
    choices: [1, 2, 3, 5, 10],
  },
  {
    key: 'places_back_after_miss',
    label: 'After a missed call, move back',
    unit: 'places',
    choices: [1, 2, 3, 5],
  },
];

/** How many days a lab test can take. 0 is the same day. */
export const LAB_DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 14, 21, 30];

const rules = Object.fromEntries(
  HOSPITAL_RULES.map(({ key, choices }) => [
    key,
    choiceField(choices, 'Choose one from the list.'),
  ]),
);

const departmentSchema = z.object(
  {
    id: idSchema('We could not find this department.'),
    ticketFee: numberField({
      max: HIGHEST_FEE,
      message: 'Type a fee of 0 or more.',
      tooHigh: 'The highest fee is Rs 10,000.',
    }),
    dailyLimit: numberField({
      max: MOST_BOOKINGS,
      message: 'Type a number of 0 or more.',
      tooHigh: 'The most is 100 bookings a day.',
    }),
  },
  'Fill in the departments.',
);

const testSchema = z.object(
  {
    id: idSchema('We could not find this test.'),
    usualDays: choiceField(LAB_DAYS, 'Choose one from the list.'),
  },
  'Fill in the lab tests.',
);

export const setupSchema = z.object({
  version: versionField,
  departments: z.array(departmentSchema, 'Fill in the departments.'),
  rules: z.object(rules, 'Fill in the queue rules.'),
  tests: z.array(testSchema, 'Fill in the lab tests.'),
});
