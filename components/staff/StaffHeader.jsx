/** The top of a staff screen: where you are in teal, a name beside it, and other things on the right. */
export function StaffHeader({ title, subtitle, children }) {
  return (
    <header className="flex min-h-19 flex-wrap items-stretch justify-between gap-x-6 border-b border-line">
      <p className="flex min-h-19 items-center bg-brand px-6 pt-1.5 text-heading font-extrabold text-white lg:px-10">
        {title}
      </p>
      {subtitle && <p className="flex grow items-center pt-1.5 font-semibold">{subtitle}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-6 py-2 text-small lg:pr-10">
        {children}
      </div>
    </header>
  );
}
