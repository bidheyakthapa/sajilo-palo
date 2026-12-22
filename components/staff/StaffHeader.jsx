/** The top of a staff screen: where you are in teal, and other things on the right. */
export function StaffHeader({ title, children }) {
  return (
    <header className="flex min-h-19 flex-wrap items-stretch justify-between gap-x-6 border-b border-line pr-6 lg:pr-10">
      <p className="flex min-h-19 items-center bg-brand px-6 pt-1.5 text-heading font-extrabold text-white lg:px-10">
        {title}
      </p>
      <div className="flex flex-wrap items-center gap-x-6 text-small">{children}</div>
    </header>
  );
}
