import { PhoneScreen } from '@/components/patient/PhoneScreen';
import { Button } from '@/components/ui/Button';

/** Both links lead to a sign-in, or straight inside for someone who is signed in. */
export default function FirstPage() {
  return (
    <PhoneScreen>
      <h1 className="text-title font-bold">See your turn without standing in line</h1>
      <div className="mt-auto flex flex-col gap-3.5 pt-8">
        <Button href="/patient" arrow>
          I am a patient
        </Button>
        <Button href="/staff" look="soft" arrow>
          I work here
        </Button>
      </div>
    </PhoneScreen>
  );
}
