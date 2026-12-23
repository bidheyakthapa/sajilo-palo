import { useJustChanged } from '@/components/staff/useJustChanged';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

/**
 * Asks before the same patient gets a second number. `question` is from useQuestion. The buttons
 * are off for the first second, or a quick second Enter would print without anyone reading.
 */
export function SamePatientDialog({ question, onPrint }) {
  const { text, answer, onAgree, onClose } = question;
  const isOff = useJustChanged(text);

  return (
    <Dialog open title="Is this the same patient?" onClose={onClose}>
      <p className="mt-2 mb-6">{text}</p>
      <div className="flex flex-col gap-3">
        <Button disabled={isOff} onClick={() => onPrint(answer.number)}>
          Print {answer.number.code}
        </Button>
        <Button look="soft" disabled={isOff} onClick={onAgree}>
          Another person
        </Button>
      </div>
    </Dialog>
  );
}
