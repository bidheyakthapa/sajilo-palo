import { BrandPanel } from '@/components/auth/BrandPanel';

/** The frame of the staff sign-in: the teal block on the left, or on top of a small screen. */
export function StaffSignInFrame({ children }) {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[41fr_59fr] lg:grid-rows-1">
      <BrandPanel beside />
      <main className="flex flex-col">{children}</main>
    </div>
  );
}
