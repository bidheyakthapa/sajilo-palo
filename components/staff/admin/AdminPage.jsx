import { ProtectedPage } from '@/components/auth/ProtectedPage';
import { AdminHeader } from '@/components/staff/admin/AdminHeader';

/** The frame of every admin page. Nothing inside it is shown to anyone but an admin. */
export function AdminPage({ children }) {
  return (
    <ProtectedPage roles={['admin']}>
      {() => (
        <div className="flex min-h-dvh flex-col">
          <AdminHeader />
          <main className="grow px-6 pt-7.5 pb-8 lg:px-10">{children}</main>
        </div>
      )}
    </ProtectedPage>
  );
}
