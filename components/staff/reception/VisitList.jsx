import { SearchBox } from '@/components/staff/reception/SearchBox';
import { VisitRow } from '@/components/staff/reception/VisitRow';
import { ConnectionNotice } from '@/components/ui/ConnectionNotice';
import { EmptyState, ErrorState, Loading } from '@/components/ui/ScreenStates';

/**
 * The search box, and today's arrivals or the people who were found. `visits` is undefined until
 * the answer to these words is here, so nobody else ever stands under "Found".
 */
export function VisitList({ search, onSearch, visits, error, onRetry, ...rowProps }) {
  const isSearching = search.trim() !== '';

  return (
    <>
      <SearchBox value={search} onChange={onSearch} />
      <h1 className="text-subtitle font-bold">{isSearching ? 'Found' : 'Arriving today'}</h1>
      {visits && <ConnectionNotice error={error} />}
      <ul className="divide-y divide-line border-t-3 border-ink">
        {visits?.map((visit) => (
          <VisitRow
            key={`${visit.patientId} ${visit.departmentId} ${visit.ticketId}`}
            visit={visit}
            {...rowProps}
          />
        ))}
      </ul>
      {!visits && !error && (
        <div className="animate-late">
          <Loading>{isSearching ? 'Looking' : 'Loading'}</Loading>
        </div>
      )}
      {!visits && error && <ErrorState message={error.message} onRetry={onRetry} />}
      {visits?.length === 0 && (
        <EmptyState title={isSearching ? 'Nobody was found' : 'Nobody is booked today'}>
          {isSearching && 'Check the spelling, or add a new patient.'}
        </EmptyState>
      )}
    </>
  );
}
