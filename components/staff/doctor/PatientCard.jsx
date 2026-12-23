/** Who the doctor sees now: the number, the name, why they came, and for how long. */
export function PatientCard({ patient, onOpenHistory }) {
  const { code, name, age, visitType, reports, testCount } = patient;
  const isSomeMissing = reports.length > 0 && reports.length < testCount;
  return (
    <div className="flex flex-wrap items-center gap-x-8 gap-y-1.5 rounded-button bg-brand-soft px-7 pt-7 pb-2.5 laptop:py-1.5">
      <p className="text-number font-extrabold laptop:text-title">{code}</p>
      <div className="grow basis-55 leading-snug">
        <h1 className="text-heading font-bold">
          {name}, {age}
        </h1>
        <p className="text-small">
          {visitType}
          {isSomeMissing && `, ${reports.length} of ${testCount} ready`}
        </p>
      </div>
      <div className="text-small font-semibold sm:text-right laptop:flex laptop:items-center laptop:gap-6">
        <p>{describeTime(patient)}</p>
        <button
          type="button"
          onClick={onOpenHistory}
          className="min-h-12 font-medium underline decoration-1 underline-offset-5"
        >
          Earlier visits
        </button>
      </div>
    </div>
  );
}

function describeTime({ hasStarted, minutes }) {
  if (hasStarted) return minutes === 0 ? 'Started just now' : `With you for ${minutes} min`;
  return minutes === 0 ? 'Called just now' : `Called ${minutes} min ago`;
}
