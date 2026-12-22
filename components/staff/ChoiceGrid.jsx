/** A question at the top, and the tiles that answer it below. */
export function ChoiceGrid({ title, top, below, children }) {
  return (
    <>
      <header className="border-b border-line px-6 pt-8 pb-9 lg:px-10 lg:pt-10">
        {top}
        <h1 className="max-w-md text-welcome leading-none font-bold">{title}</h1>
        <div className="mt-3 text-muted">{below}</div>
      </header>
      <div className="grid grow auto-rows-fr sm:grid-cols-2 xl:grid-cols-3">{children}</div>
    </>
  );
}
