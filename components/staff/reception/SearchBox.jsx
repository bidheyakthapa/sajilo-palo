import { Search } from 'lucide-react';
import { LONGEST_SEARCH } from '@/lib/validation/reception';

export function SearchBox({ value, onChange }) {
  return (
    <div className="relative">
      <Search aria-hidden="true" size={28} className="absolute top-4.5 left-4.5" />
      <input
        type="search"
        aria-label="Search patients"
        placeholder="Name, phone or number"
        maxLength={LONGEST_SEARCH}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-16 w-full rounded-md border border-ink bg-white pt-1 pr-3.5 pl-15 font-medium placeholder:text-muted"
      />
    </div>
  );
}
