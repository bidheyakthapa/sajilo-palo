import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';

const PROBLEMS = {
  code_too_old: { title: 'This code is too old', help: 'Scan the one at reception now.' },
  wrong_code: { title: 'This code is not right', help: 'Scan the one at reception.' },
};

/** The page after scanning a code that cannot be used. */
export default async function CodeNotAcceptedPage({ searchParams }) {
  const { problem } = await searchParams;
  const { title, help } = PROBLEMS[problem] ?? PROBLEMS.wrong_code;

  return (
    <PatientPage>
      <div className="pt-6" role="alert">
        <PageHeading title={title} />
        <p className="mt-3">{help} It changes every 30 minutes.</p>
        <p className="mt-3 text-muted">No camera? The reception desk can give you a number.</p>
      </div>
      <div className="mt-auto pt-8">
        <Button href="/patient" arrow>
          Go to the home page
        </Button>
      </div>
    </PatientPage>
  );
}
