import { planNextSteps } from '@/lib/nextSteps';

/**
 * The page "what to do next" after a doctor asked for tests or medicine. `visit` is the last one
 * from findVisitsOfTicket. `placeKind` is where the patient waits now: 'payment', 'lab' or
 * 'pharmacy', or null while the lab works on the report.
 * `steps` holds the places that are left. The first one is happening now.
 */
export function describeAfterDoctor(visit, placeKind) {
  const { tests, medicines, doctorName, patientSummary } = visit;
  const { steps } = planNextSteps({ tests, hasMedicine: medicines.length > 0, sendTo: null });
  // Without a line, the next thing that happens is the step after the lab.
  const now = placeKind ? steps.indexOf(placeKind) : steps.indexOf('lab') + 1;
  return {
    doctorName,
    summary: patientSummary,
    tests: tests.map(({ name }) => name),
    steps: steps.slice(now),
  };
}
