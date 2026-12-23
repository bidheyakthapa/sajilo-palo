import { formatDayAndDate } from '@/lib/time/clock';

/**
 * Where a patient goes after the lab, after the pharmacy, or when their last report arrives.
 * `report` comes from findReportProgress, and `medicines` from findMedicinesToGive.
 * Paid medicine is fetched while they wait. Medicine that the doctor kept for later is paid for
 * and fetched only if they go home first.
 * When their doctor has left but another one is here, they choose between that one and another
 * day. After they chose a day, both `isDoctorHere` and `isOtherDoctorHere` are false.
 */
export function chooseNextPlace({ report, medicines, isDoctorHere, isOtherDoctorHere, today }) {
  const isReady = report?.missingCount === 0;
  if (isReady && isDoctorHere) return 'doctor';
  if (medicines.some(({ isPaid }) => isPaid)) return 'pharmacy';
  if (isReady && isOtherDoctorHere) return 'choose';

  const isDueToday = report !== null && !isReady && report.readyOn <= today;
  if (isDueToday) return 'wait_here';
  if (medicines.length > 0) return 'payment';
  return report ? 'home_until_return' : 'home';
}

/**
 * What the staff should tell the patient, for someone who has no phone. `nextVisit` is what is
 * booked for the report, or null. It can be with another doctor, because the own one has left.
 */
export function describeNextPlace({ place, code, goTo, report, nextVisit = null }) {
  if (place === 'doctor') return `${code} is back in the line of ${report.doctorName}.`;
  if (place === 'pharmacy' || place === 'payment') return `Send ${code} to ${goTo}.`;
  if (place === 'choose') {
    return `${report.doctorName} has left. Send ${code} to reception to choose a doctor or a day.`;
  }
  if (place === 'wait_here') return `${code} waits here for the report.`;
  if (place === 'home') return `${code} is finished and can go home.`;
  if (report.missingCount === 0) {
    const { doctorName } = nextVisit ?? report;
    return `${code} can go home, and comes back to see ${doctorName} for free.`;
  }
  return `${code} can go home. The report is due on ${formatDayAndDate(report.readyOn)}.`;
}
