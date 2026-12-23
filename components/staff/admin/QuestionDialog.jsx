import { ConfirmDialog } from '@/components/ui/ConfirmDialog';

/** Shows what a change means for patients, before it is saved. `question` is from useQuestion. */
export function QuestionDialog({ question, title = 'Read this first', agreeLabel = 'Save anyway' }) {
  if (!question) return null;
  return (
    <ConfirmDialog
      open
      title={title}
      safeLabel="Go back"
      dangerLabel={agreeLabel}
      onSafe={question.onClose}
      onDanger={question.onAgree}
    >
      {question.text.split('\n').map((sentence) => (
        <p key={sentence} className="mt-2">
          {sentence}
        </p>
      ))}
    </ConfirmDialog>
  );
}
