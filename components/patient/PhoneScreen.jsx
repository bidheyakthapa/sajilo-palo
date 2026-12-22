import { BrandPanel } from '@/components/auth/BrandPanel';

/** The frame of the first page and the patient sign-in: the teal block, then the content. */
export function PhoneScreen({ children }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col">
      <BrandPanel />
      <div className="flex grow flex-col px-6 pt-8 pb-6">{children}</div>
    </main>
  );
}
