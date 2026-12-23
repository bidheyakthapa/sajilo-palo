import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

/** Asks before the same patient gets a second number. `question` is from useQuestion. */
export function SamePatientDialog({ question, onPrint }) {
  if (!question) return null;
  const { text, answer, onAgree, onClose } = question;

  return (
    <Dialog open title="Is this the same patient?" onClose={onClose}>
      <p className="mt-2 mb-6">{text}</p>
      <div className="flex flex-col gap-3">
        <Button onClick={() => onPrint(answer.number)}>Print {answer.number.code}</Button>
        <Button look="soft" onClick={onAgree}>
          Another person
        </Button>
      </div>
    </Dialog>
  );
}
