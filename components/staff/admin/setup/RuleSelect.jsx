import { Select } from '@/components/ui/Select';

/** One line of the rules: what it means on the left, and the number on the right. */
export function RuleSelect({ label, options, value, error, onChange }) {
  return (
    <div className="flex min-h-15 items-center justify-between gap-4 border-t border-line py-1.5 leading-tight">
      <p aria-hidden="true" className="pt-1">
        {label}
      </p>
      <div className="w-35 shrink-0">
        <Select
          compact
          label={label}
          options={options}
          value={value}
          error={error}
          onChange={(event) => onChange(Number(event.target.value))}
        />
      </div>
    </div>
  );
}
