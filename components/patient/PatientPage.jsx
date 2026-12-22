/** The frame of a patient page: one column that fills a phone, and the middle of a big screen. */
export function PatientPage({ children }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pt-3.5 pb-6">{children}</main>
  );
}
