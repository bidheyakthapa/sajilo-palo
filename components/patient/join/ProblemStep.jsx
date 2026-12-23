import { useState } from 'react';
import toast from 'react-hot-toast';
import { PatientPage } from '@/components/patient/PatientPage';
import { ClosedNotice } from '@/components/patient/join/ClosedNotice';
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

/**
 * "What is the problem?". A department that takes no walk-ins now is faded, and a tap says why.
 * With `isForLater` the visit is on another day, so that does not matter. Otherwise, `patientId`
 * is the person who can book a time instead.
 */
export function ProblemStep(props) {
  const { patientId, progress, isBusy, isForLater, onChoose, onNotSure, onBack } = props;
  const { data: clinics, error, refresh } = useLiveData('/api/clinics');
  const [tappedId, setTappedId] = useState(null);

  const isClosed = (clinic) => !isForLater && clinic.problem !== null;
  const closedClinic = clinics?.find((clinic) => clinic.id === tappedId && isClosed(clinic));

  function choose(clinic) {
    setTappedId(clinic.id);
    if (isClosed(clinic)) toast.error(clinic.problem, { id: 'closed' });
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
                faded={isClosed(clinic)}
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
      {closedClinic && <ClosedNotice clinic={closedClinic} patientId={patientId} />}
    </PatientPage>
  );
}
