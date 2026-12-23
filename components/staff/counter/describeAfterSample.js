import { chooseNextPlace } from '@/lib/services/lab/chooseNextPlace';

/**
 * Tells the lab what happens to a patient when it presses the button. The server uses the same
 * rule afterwards. `days` has the day of each report, and `medicines` says only whether each
 * medicine is paid.
 */
export function describeAfterSample({ name, doctorName, today, days, medicines }) {
  const report = { missingCount: days.length, readyOn: days.toSorted().at(-1) };
  const place = chooseNextPlace({ report, medicines, isDoctorHere: true, today });
  const isLater = report.readyOn > today;

  if (place === 'wait_here') return `${name} waits here, then goes back to ${doctorName}.`;
  if (place === 'home_until_return') {
    return `${name} can go home and will be told when it is ready.`;
  }
  return isLater
    ? `The report comes on another day. ${name} gets the medicine first, then goes home.`
    : `${name} gets the medicine while waiting, then goes back to ${doctorName}.`;
}
