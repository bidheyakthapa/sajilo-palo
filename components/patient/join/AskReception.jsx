import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { DeskPicture } from '@/components/ui/pictures/placePictures';

/** For someone who is not sure what the problem is. They get no number here. */
export function AskReception({ onBack }) {
  return (
    <PatientPage>
      <PageHeading title="Go to the reception desk" onBack={onBack} />
      <div className="my-8">
        <DeskPicture size={120} />
      </div>
      <p>Tell them how you feel. They will choose the right department and give you a number.</p>
      <div className="mt-auto pt-8">
        <Button href="/patient" look="soft">
          Go to the home page
        </Button>
      </div>
    </PatientPage>
  );
}
