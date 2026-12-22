/** Who comes next at this desk, in order. */
export function NextList({ people, hint }) {
  return (
    <aside className="flex flex-col gap-3.5">
      <h2 className="text-subtitle font-bold">Next</h2>
      <ul className="divide-y divide-line border-t-3 border-ink">
        {people.map(({ stopId, code, work }) => (
          <li key={stopId} className="flex min-h-17 items-center gap-4 pt-1.5">
            <span className="min-w-15.5 text-code font-extrabold">{code}</span>
            <span className="leading-tight">{work.short}</span>
          </li>
        ))}
      </ul>
      {people.length === 0 && <p className="text-muted">Nobody yet</p>}
      <p className="text-small text-muted">{hint}</p>
    </aside>
  );
}
