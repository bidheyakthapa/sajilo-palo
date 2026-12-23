/** One thing to tick, with its text beside it. */
export function Checkbox({ checked, onChange, children }) {
  return (
    <label className="flex min-h-12 items-center gap-3 text-small">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-6.5 shrink-0 accent-ink"
      />
      <span className="pt-1">{children}</span>
    </label>
  );
}
