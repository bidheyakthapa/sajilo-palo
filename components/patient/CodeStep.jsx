import { PhoneScreen } from '@/components/patient/PhoneScreen';
import { Button } from '@/components/ui/Button';
import { EntryField } from '@/components/ui/EntryField';
import { useForm } from '@/lib/api/useForm';
import { codeSchema } from '@/lib/validation/signIn';

/** Step 2: shows the code and asks the person to type it. */
export function CodeStep({ phone, codeToShow, onSuccess, onError, onBack }) {
  const { field, submit, isSending } = useForm({
    schema: codeSchema,
    path: '/api/auth/check-code',
    startValues: { phone, code: '' },
    onSuccess,
    onError,
  });

  return (
    <PhoneScreen>
      <h1 className="sr-only">Type your code</h1>
      <form onSubmit={submit} noValidate className="flex grow flex-col gap-4.5">
        <p className="flex items-end justify-between gap-3 font-medium">
          Your code is
          <strong className="text-ticket font-extrabold tracking-[4px]">{codeToShow}</strong>
        </p>
        <div className="border-t border-line pt-4">
          <EntryField
            label="Type it here"
            look="code"
            autoComplete="one-time-code"
            maxLength={4}
            placeholder="0000"
            autoFocus
            {...field('code')}
          />
        </div>
        <div className="mt-auto">
          <Button type="submit" arrow disabled={isSending}>
            Continue
          </Button>
          <button
            type="button"
            onClick={onBack}
            className="mx-auto mt-2 block min-h-12 text-small font-medium underline decoration-1 underline-offset-5"
          >
            Use a different number
          </button>
        </div>
      </form>
    </PhoneScreen>
  );
}
