const STEPS = ['Arrived', 'Pay', 'Doctor', 'Home'];

/** How far a visit has come. `now` is the name of the step that is happening. */
export function VisitSteps({ now }) {
  const nowIndex = STEPS.indexOf(now);

  return (
    <ol aria-label="Your visit so far" className="grid grid-cols-4 gap-1.5">
      {STEPS.map((step, index) => (
        <li
          key={step}
          aria-current={index === nowIndex ? 'step' : undefined}
          className={`border-t-7 pt-2 text-small leading-none ${lookOf(index, nowIndex)}`}
        >
          {step}
        </li>
      ))}
    </ol>
  );
}

function lookOf(index, nowIndex) {
  if (index < nowIndex) return 'border-ink font-medium';
  if (index === nowIndex) return 'border-brand font-bold';
  return 'border-line font-medium text-muted';
}
