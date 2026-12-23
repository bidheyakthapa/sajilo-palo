import toast from 'react-hot-toast';
import { PatientPage } from '@/components/patient/PatientPage';
import { ProblemTile } from '@/components/patient/join/ProblemTile';
import { PageHeading } from '@/components/ui/PageHeading';
import { BuildingPicture } from '@/components/ui/pictures/placePictures';
import {
  BearPicture,
  EyePicture,
  PlasterPicture,
  SpeechPicture,
  ThermometerPicture,
  ToothPicture,
} from '@/components/ui/pictures/problemPictures';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

const PROBLEMS = {
  Medicine: { picture: ThermometerPicture, detail: 'Fever, cough, pain' },
  Children: { picture: BearPicture, detail: 'Under 14 years' },
  Dental: { picture: ToothPicture, detail: 'Teeth and gums' },
  Eye: { picture: EyePicture, detail: 'Sight, sore eyes' },
  Skin: { picture: PlasterPicture, detail: 'Rash, itching, hair' },
};
// For a department that the admin adds later.
const OTHER = { picture: BuildingPicture, detail: 'Ask what they treat' };

/** Step 2. A department that takes no walk-ins now is faded, and a tap says why. */
export function ProblemStep({ progress, isBusy, onChoose, onNotSure, onBack }) {
  const { data: clinics, error, refresh } = useLiveData('/api/clinics');

  function choose(clinic) {
    if (clinic.problem) toast.error(clinic.problem);
    else onChoose({ id: clinic.id, name: clinic.name });
  }

  return (
    <PatientPage>
      <PageHeading title="What is the problem?" onBack={onBack} aside={progress} />
      {!clinics && !error && <Loading />}
      {!clinics && error && <ErrorState message={error.message} onRetry={refresh} />}
      {clinics && (
        <div className="-mx-6 mt-5.5 grid grid-cols-2 border-b border-line">
          {clinics.map((clinic) => {
            const { picture, detail } = PROBLEMS[clinic.name] ?? OTHER;
            return (
              <ProblemTile
                key={clinic.id}
                picture={picture}
                title={clinic.name}
                detail={detail}
                faded={clinic.problem !== null}
                disabled={isBusy}
                onClick={() => choose(clinic)}
              />
            );
          })}
          <ProblemTile
            picture={SpeechPicture}
            title="Not sure"
            detail="Reception will help"
            onClick={onNotSure}
          />
        </div>
      )}
    </PatientPage>
  );
}
