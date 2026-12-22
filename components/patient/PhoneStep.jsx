import { PhoneScreen } from '@/components/patient/PhoneScreen';
import { Button } from '@/components/ui/Button';
import { EntryField } from '@/components/ui/EntryField';
import { useForm } from '@/lib/api/useForm';
import { phoneSchema } from '@/lib/validation/signIn';

/** Step 1: asks for the phone number. */
export function PhoneStep({ phone, onSuccess }) {
  const { field, submit, isSending } = useForm({
    schema: phoneSchema,
    path: '/api/auth/send-code',
    startValues: { phone },
    onSuccess,
  });

  return (
    <PhoneScreen>
      <h1 className="sr-only">Patient sign in</h1>
      <form onSubmit={submit} noValidate className="flex grow flex-col gap-5">
        <EntryField
          label="Your phone number"
          look="heading"
          type="tel"
          autoComplete="tel-national"
          placeholder="98XXXXXXXX"
          {...field('phone')}
        />
        <p className="text-small text-muted">We will show you a code. There is no password.</p>
        <div className="mt-auto">
          <Button type="submit" arrow disabled={isSending}>
            Get my code
          </Button>
          <p className="mt-3.5 text-small text-muted">No phone? Go to the reception desk.</p>
        </div>
      </form>
    </PhoneScreen>
  );
}
