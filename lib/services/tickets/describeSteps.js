import { capitalize } from '@/lib/capitalize';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

/**
 * What to do after the doctor, as { title, text, steps }. The first step is the one to do now.
 * `place` is where the patient waits, or null when they are in no line until their report comes.
 * `report` is null for someone with no tests, and its `comesBackAt` is the other day that they chose
 * because their doctor has gone home. `mustPayFor` can hold 'lab' and 'pharmacy'.
 */
export function describeSteps({ place, report, mustPayFor, hasPaidMedicine }) {
  const doctor = report ? [describeReturn(report)] : [];
  if (place === null) {
    const wait = { kind: 'lab', title: 'Stay in the hospital', detail: 'You are in no line' };
    const text = 'The lab has your sample. We tell you here when the report is ready.';
    return { title: 'Wait for your report', text, steps: [wait, ...doctor] };
  }

  const needsLab = place.kind === 'lab' || mustPayFor.includes('lab');
  const needsPharmacy = hasPaidMedicine || mustPayFor.includes('pharmacy');
  const later = [];
  if (needsLab && place.kind !== 'lab') {
    later.push({ kind: 'lab', title: 'Lab', detail: 'After you pay' });
  }
  if (needsPharmacy && place.kind !== 'pharmacy') {
    later.push({ kind: 'pharmacy', title: 'Pharmacy', detail: 'To get your medicine' });
  }
  return {
    ...(needsLab ? describeTests(report) : describeMedicine(report)),
    steps: [describeNow(place), ...later, ...doctor],
  };
}

function describeTests({ tests }) {
  const title = tests.length === 1 ? 'You need a test' : `You need ${tests.length} tests`;
  return { title, text: tests.map(({ name }) => name).join(', ') };
}

function describeMedicine(report) {
  const isLast = report === null || report.takesDays || Boolean(report.comesBackAt);
  return { title: 'Get your medicine', text: isLast ? 'After that you can go home.' : null };
}

function describeNow({ kind, name, isCalled, hasStation, waitMinutes }) {
  const title = kind === 'payment' ? `Pay at ${name}` : `Go to ${name}`;
  if (!hasStation) return { kind, title, detail: 'Wait there until a desk opens' };
  if (isCalled) return { kind, title, detail: 'It is your turn. Go now' };
  const minutes = Math.ceil(waitMinutes);
  const wait =
    minutes === 0 ? 'No wait' : `About ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`;
  return { kind, title, detail: `Go now. ${wait}` };
}

function describeReturn({ doctorName, roomName, isReady, takesDays, comesBackAt }) {
  const title = `Back to ${doctorName}`;
  if (comesBackAt) {
    const detail = `${formatDayAndDate(comesBackAt)}, ${formatTime(comesBackAt)}`;
    return { kind: 'doctor', title, detail };
  }
  if (takesDays)
    return { kind: 'doctor', title, detail: 'On another day, when the report is ready' };
  const when = isReady ? 'your report is ready' : 'when the report is ready';
  return { kind: 'doctor', title, detail: roomName ? `${roomName}, ${when}` : capitalize(when) };
}
