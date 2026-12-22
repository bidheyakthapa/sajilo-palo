import { PatientPage } from '@/components/patient/PatientPage';
import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';
import { PhoneScanPicture } from '@/components/ui/pictures/PhoneScanPicture';
import { ScanTargetPicture } from '@/components/ui/pictures/ScanTargetPicture';
import { firstName } from '@/lib/firstName';

/**
 * Step 3. The phone's own camera opens the link in the code, so this page only explains it.
 * After the scan the button appears, here or in the new tab.
 */
export function ScanStep({ choice, hasScanned, isBusy, onContinue, onBack }) {
  const { person, clinic } = choice;

  return (
    <PatientPage>
      <PageHeading
        title={hasScanned ? 'You have scanned the code' : 'Scan the code at reception'}
        onBack={onBack}
        aside="3 of 3"
      />
      <div className="-mx-6 mt-5.5 mb-5.5 flex h-72.5 items-center justify-center gap-6.5 bg-ink">
        <ScanTargetPicture />
        <PhoneScanPicture />
      </div>
      {hasScanned ? (
        <div className="flex grow flex-col">
          <p>
            Take a number for <strong>{firstName(person.name)}</strong> in{' '}
            <strong>{clinic.name}</strong>.
          </p>
          <div className="mt-auto pt-6">
            <Button arrow disabled={isBusy} onClick={onContinue}>
              Get my number
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p>
            Find this screen near the reception desk. Open your phone&apos;s camera, point it at the
            code and tap the link.
          </p>
          <p className="mt-auto pt-6 text-small text-muted">
            No camera? The reception desk can give you a number.
          </p>
        </>
      )}
    </PatientPage>
  );
}
