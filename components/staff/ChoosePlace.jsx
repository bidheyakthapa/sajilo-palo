import toast from 'react-hot-toast';
import { SignOutButton } from '@/components/auth/SignOutButton';
import { ChoiceGrid } from '@/components/staff/ChoiceGrid';
import { ChoiceTile } from '@/components/staff/ChoiceTile';
import {
  BuildingPicture,
  CapsulePicture,
  DeskPicture,
  FlaskPicture,
  MoneyPicture,
  StethoscopePicture,
} from '@/components/ui/pictures/placePictures';
import { PLACES, placeOf } from '@/lib/auth/places';

const PICTURES = {
  reception: DeskPicture,
  doctor: StethoscopePicture,
  payment: MoneyPicture,
  lab: FlaskPicture,
  pharmacy: CapsulePicture,
  admin: BuildingPicture,
};

/** Shows every place in the hospital. Only the one for this person's role can be opened. */
export function ChoosePlace({ name, role, onChooseDesk }) {
  function explain() {
    toast.error(`Your staff number is for: ${placeOf(role).label}. Choose that one.`);
  }

  return (
    <ChoiceGrid
      title="Where are you working today?"
      fill
      below={
        <div className="flex flex-wrap items-center justify-between gap-x-6">
          <p>This screen stays open until your shift ends.</p>
          <SignOutButton>Not {name}? Sign out</SignOutButton>
        </div>
      }
    >
      {PLACES.map((place) => {
        const Picture = PICTURES[place.role];
        const isTheirs = place.role === role;
        return (
          <ChoiceTile
            key={place.role}
            picture={<Picture size={72} />}
            faded={!isTheirs}
            href={isTheirs && !place.hasDesks ? place.path : undefined}
            onClick={isTheirs ? onChooseDesk : explain}
          >
            {place.label}
          </ChoiceTile>
        );
      })}
    </ChoiceGrid>
  );
}
