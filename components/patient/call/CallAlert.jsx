'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BellContext } from '@/components/patient/call/BellContext';
import { TurnScreen } from '@/components/patient/call/TurnScreen';
import { useBell } from '@/components/patient/call/useBell';
import { forgetNotes } from '@/components/staff/doctor/savedNotes';
import { useLiveData } from '@/lib/api/useLiveData';

// The time of the last call that was answered, for each ticket. Every page has its own
// CallAlert, so this is kept outside. Otherwise the next page would ring again.
const answeredCalls = new Map();

/**
 * Around every page of a patient. When anyone in the family is called, the whole phone shows it
 * and rings, whatever page is open. The page behind it stays as it is.
 */
export function CallAlert({ children }) {
  const router = useRouter();
  const { data: tickets, error, refresh } = useLiveData('/api/ticket');
  const [, setLastAnswer] = useState(null); // only to draw again after an answer
  const called = tickets?.find(isRinging);
  const bell = useBell(Boolean(called));

  // A doctor may have used this tab before without signing out.
  useEffect(() => {
    forgetNotes();
  }, []);

  function answer() {
    answeredCalls.set(called.id, called.place.calledAt);
    setLastAnswer(called.place.calledAt);
    router.push(`/patient/ticket/${called.id}`);
  }

  return (
    <BellContext value={bell}>
      {called && (
        <TurnScreen
          key={called.id}
          ticket={called}
          error={error}
          onComing={answer}
          refresh={refresh}
        />
      )}
      <div hidden={Boolean(called)}>{children}</div>
    </BellContext>
  );
}

/** A second call has a new time, so it rings again. At a payment window they stand there already. */
function isRinging({ id, place }) {
  if (!place?.isCalled || place.kind === 'payment') return false;
  return answeredCalls.get(id) !== place.calledAt;
}
