import { UpcomingRow } from '@/components/patient/visits/UpcomingRow';
import { useLiveData } from '@/lib/api/useLiveData';

const MOST_ROWS = 3;

/** The nearest visits that the family has booked. The rest are in Visits. */
export function UpcomingRows() {
  // The home page works without them, so a failure here shows nothing. Visits says what is wrong.
  const { data: appointments = [] } = useLiveData('/api/appointments');
  return appointments
    .slice(0, MOST_ROWS)
    .map((appointment) => <UpcomingRow key={appointment.id} appointment={appointment} />);
}
