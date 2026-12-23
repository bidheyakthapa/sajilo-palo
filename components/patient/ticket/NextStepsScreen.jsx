import { PageHeading } from '@/components/ui/PageHeading';
import {
  CapsulePicture,
  FlaskPicture,
  MoneyPicture,
  StethoscopePicture,
} from '@/components/ui/pictures/placePictures';
import { SummaryLink } from '@/components/patient/visit/SummaryLink';

const PICTURES = {
  payment: MoneyPicture,
  lab: FlaskPicture,
  pharmacy: CapsulePicture,
  doctor: StethoscopePicture,
};

/** What to do after the doctor. The teal row is the step to do now, and the rest comes after. */
export function NextStepsScreen({ ticket }) {
  const { report, steps } = ticket.afterDoctor;
  const [now, ...later] = steps.steps;

  return (
    <>
      <PageHeading
        title={steps.title}
        backHref="/patient"
        aside={`${ticket.patientName}, ${ticket.code}`}
      />
      <p className="mt-3.5 mb-6.5">{steps.text}</p>
      <ol className="-mx-6">
        <li aria-current="step" className="flex items-center gap-5 bg-brand px-6 pt-6.5 pb-5.5 text-white">
          <StepPicture kind={now.kind} size={62} onBrand />
          <div className="leading-tight">
            <p className="text-large font-extrabold text-balance">{now.title}</p>
            {now.location && <p className="mt-1 font-semibold">{now.location}</p>}
            <p className="mt-1">{now.detail}</p>
          </div>
        </li>
        {later.map(({ kind, title, location, detail }) => (
          <li key={kind} className="flex items-center gap-5 border-b border-line px-6 pt-4.5 pb-3.5">
            <StepPicture kind={kind} size={46} />
            <div className="leading-tight">
              <p className="text-subtitle font-semibold">{title}</p>
              {location && <p className="mt-1">{location}</p>}
              <p className="mt-1 text-muted">{detail}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5.5 text-muted">
        You do not need a new number. This page changes by itself when each step is done.
      </p>
      {report && !report.takesDays && !report.isReady && <IfItTakesDays />}
      <SummaryLink ticketId={ticket.id} />
    </>
  );
}

function StepPicture({ kind, size, onBrand }) {
  const Picture = PICTURES[kind];
  return <Picture size={size} onBrand={onBrand} />;
}

function IfItTakesDays() {
  return (
    <details className="mt-4">
      <summary className="min-h-12 cursor-pointer pt-2.5 font-medium underline decoration-1 underline-offset-5">
        What if the report takes days?
      </summary>
      <p>
        Then the lab tells you the day, and you can go home. You see it here when it is ready, and
        come back to the same doctor for free.
      </p>
    </details>
  );
}
