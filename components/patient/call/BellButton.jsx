import { Bell, BellRing } from 'lucide-react';
import { use } from 'react';
import { BellContext } from '@/components/patient/call/BellContext';
import { Button } from '@/components/ui/Button';

/** Says whether the phone will ring, and plays the sound once. */
export function BellButton() {
  const { isOn, play } = use(BellContext);
  if (!isOn) {
    return (
      <Button look="soft" size="medium" onClick={play}>
        <Bell aria-hidden="true" size={24} className="-mt-1.5" />
        Tap to turn on the sound
      </Button>
    );
  }
  return (
    <div className="flex min-h-15 items-center gap-3">
      <BellRing aria-hidden="true" size={24} />
      <span className="grow pt-1 font-semibold">Your phone will ring</span>
      <button
        type="button"
        onClick={play}
        className="min-h-15 px-2 font-medium underline decoration-1 underline-offset-5"
      >
        Hear it
      </button>
    </div>
  );
}
