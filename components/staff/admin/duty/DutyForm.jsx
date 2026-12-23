import toast from 'react-hot-toast';
import { DutyChanges } from '@/components/staff/admin/duty/DutyChanges';
import { useUnsavedChanges } from '@/components/staff/admin/useUnsavedChanges';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { useForm } from '@/lib/api/useForm';
import { WEEKDAYS } from '@/lib/time/weekdays';
import { bookingDutySchema } from '@/lib/validation/admin/bookingDuty';

/**
 * The booking doctor of one department for every weekday. `loaded` is from useLoadedData, and
 * `onChanged` receives whether there are changes that are not saved.
 */
export function DutyForm({ department, loaded, onChanged }) {
  const form = useForm({
    schema: bookingDutySchema,
    path: '/api/admin/booking-duty',
    startValues: {
      departmentId: department.id,
      version: department.version,
      days: department.days.map(({ weekday, stationId }) => ({ weekday, stationId })),
    },
    onSuccess: async ({ version }, sent) => {
      toast.success(`Booking duty in ${department.name} is saved.`);
      form.change('version', version);
      setSaved({ ...sent, version });
      await loaded.refresh();
      form.unlock();
    },
    onError: ({ code }) => {
      if (code === 'changed_by_other') loaded.startAgain();
    },
  });
  const { values, errors, change, formProps, isSending } = form;
  const setSaved = useUnsavedChanges(values, onChanged);

  function choose(weekday, stationId) {
    const days = values.days.map((day) => (day.weekday === weekday ? { ...day, stationId } : day));
    change('days', days);
  }

  return (
    <form {...formProps} className="flex flex-col gap-5.5">
      <div>
        <h2 className="mb-2 text-heading font-bold">{department.name}</h2>
        <p>
          One doctor a day sees the booked patients. Walk-ins go to the others first. People who are
          already booked keep their doctor.
        </p>
      </div>
      <div>
        {department.days.map(({ weekday, doctors }, index) => (
          <DutyRow
            key={weekday}
            weekday={weekday}
            doctors={doctors}
            stationId={values.days[index].stationId}
            error={errors[`days.${index}.stationId`]}
            onChoose={(stationId) => choose(weekday, stationId)}
          />
        ))}
      </div>
      <DutyChanges changes={department.changes} />
      <Button type="submit" disabled={isSending}>
        Save
      </Button>
    </form>
  );
}

function DutyRow({ weekday, doctors, stationId, error, onChoose }) {
  const name = WEEKDAYS[weekday];
  return (
    <div className="grid min-h-15 grid-cols-[110px_1fr] items-center gap-x-4 border-t border-line py-1.5 sm:grid-cols-[140px_280px_1fr]">
      <p className="pt-1 font-semibold">{name}</p>
      {doctors.length === 0 ? (
        <p className="pt-1 text-muted sm:col-span-2">No doctor works</p>
      ) : (
        <Select
          compact
          label={`Booking doctor on ${name}`}
          options={[
            ...doctors.map((doctor) => ({ value: doctor.id, label: doctor.name })),
            { value: '', label: 'Nobody' },
          ]}
          value={stationId ?? ''}
          error={error}
          onChange={(event) => onChoose(Number(event.target.value) || null)}
        />
      )}
      {doctors.length > 0 && stationId === null && (
        <p className="col-start-2 pt-1 text-label text-danger sm:col-start-3">
          Nobody can book on this day.
        </p>
      )}
    </div>
  );
}
