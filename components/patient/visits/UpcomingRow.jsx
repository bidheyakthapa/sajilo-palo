import { ActionRow } from '@/components/patient/ActionRow';
import { detailOf, titleOf } from '@/components/patient/visits/describeUpcoming';

/** One visit to come, on the home page and under the first one in Visits. */
export function UpcomingRow({ appointment }) {
  return (
    <ActionRow
      size="small"
      title={titleOf(appointment)}
      detail={detailOf(appointment)}
      isUrgent={appointment.isDoctorAway}
      href={`/patient/appointments/${appointment.id}`}
    />
  );
}
