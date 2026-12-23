import { useEffect, useId, useRef } from 'react';
import { Chip } from '@/components/ui/Chip';
import { FieldError } from '@/components/ui/FieldError';
import { ErrorState, Loading } from '@/components/ui/ScreenStates';
import { useLiveData } from '@/lib/api/useLiveData';

/** Another department to send the patient to. A second tap takes the choice back. */
export function SendToField({ stopId, value, error, onChange }) {
  const headingId = useId();
  const box = useRef(null);
  const {
    data,
    error: loadError,
    refresh,
  } = useLiveData(`/api/consult/departments?stopId=${stopId}`);

  // The button that opens this is far away, and the Save button covers the end of the form.
  const hasLoaded = Boolean(data);
  useEffect(() => {
    // The braces matter. New browsers return a promise here, and React would call it as a clean-up.
    box.current.scrollIntoView({ block: 'center' });
  }, [hasLoaded]);

  return (
    <div ref={box} role="group" aria-labelledby={headingId} className="flex flex-col gap-2">
      <h2 id={headingId} className="font-bold">
        Send to another department
      </h2>
      {!data && !loadError && <Loading />}
      {!data && loadError && <ErrorState message={loadError.message} onRetry={refresh} />}
      <div className="flex flex-wrap gap-2">
        {data?.map(({ problem, ...department }) => (
          <Chip
            key={department.id}
            chosen={value?.id === department.id}
            disabled={problem !== null}
            detail={problem ?? (department.needsFee ? 'pays first' : 'no fee')}
            onClick={() => onChange(value?.id === department.id ? null : department)}
          >
            {department.name}
          </Chip>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </div>
  );
}
