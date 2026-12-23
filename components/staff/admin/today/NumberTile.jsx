/** One big number. Without a value, such as the average wait of an empty morning, it is a dash. */
export function NumberTile({ value, unit, label }) {
  return (
    <div className="border-t-3 border-ink pt-4">
      <p className="text-ticket font-extrabold">
        {value ?? '–'}
        {unit && value !== null && <span className="text-subtitle"> {unit}</span>}
      </p>
      <p className="mt-1 text-small">{label}</p>
    </div>
  );
}
