'use client';

import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/Button';
import { EntryField } from '@/components/ui/EntryField';
import { useForm } from '@/lib/api/useForm';
import { staffSignInSchema } from '@/lib/validation/signIn';

/** Asks for the staff number and PIN. */
export function StaffSignIn() {
  const router = useRouter();
  const { field, submit, isSending } = useForm({
    schema: staffSignInSchema,
    path: '/api/auth/staff-sign-in',
    startValues: { staffNo: '', pin: '' },
    onSuccess: () => router.replace('/staff'), // Back should not show the sign-in again
  });

  return (
    <form
      onSubmit={submit}
      noValidate
      className="m-auto flex w-full max-w-120 flex-col gap-7 px-6 py-10 lg:px-10"
    >
      <h1 className="text-welcome leading-none font-bold">Staff sign in</h1>
      <EntryField
        label="Staff number"
        autoComplete="username"
        maxLength={4}
        placeholder="1024"
        {...field('staffNo')}
      />
      <EntryField
        label="PIN"
        type="password"
        autoComplete="current-password"
        maxLength={6}
        placeholder="6 digits"
        {...field('pin')}
      />
      <div className="mt-2">
        <Button type="submit" arrow disabled={isSending}>
          Sign in
        </Button>
      </div>
      <p className="text-small text-muted">Forgot your PIN? The admin can give you a new one.</p>
    </form>
  );
}
