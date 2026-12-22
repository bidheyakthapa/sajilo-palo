import { useEffect, useState } from 'react';

const TIME_TO_LOOK = 1000;

/**
 * True for one second after a new patient appears on a staff screen. Turn the buttons off
 * meanwhile: a quick second press was meant for the patient before.
 * `patientKey` is something that is different for each patient, such as the stop id.
 */
export function useJustChanged(patientKey) {
  const [seenKey, setSeenKey] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setSeenKey(patientKey), TIME_TO_LOOK);
    return () => clearTimeout(timer);
  }, [patientKey]);

  return seenKey !== patientKey;
}
