/**
 * What a doctor can answer to "Come back in". `days` is how far ahead to look for a time.
 * The page shows these, and the rules of the form accept no others.
 */
export const COME_BACK_CHOICES = [
  { value: 'none', label: 'No need' },
  { value: '3 days', label: '3 days', days: 3 },
  { value: '1 week', label: '1 week', days: 7 },
  { value: '2 weeks', label: '2 weeks', days: 14 },
  { value: 'date', label: 'Pick a date' },
];

/** The answer that keeps a visit which was booked earlier today. */
export const BOOKED_ALREADY = 'booked';
