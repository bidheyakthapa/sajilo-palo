import { useId, useState } from 'react';
import { CallButtons } from '@/components/staff/counter/CallButtons';
import { useDeskForm } from '@/components/staff/counter/useDeskForm';
import { FieldError } from '@/components/ui/FieldError';
import { joinWithAnd } from '@/lib/joinWithAnd';
import { giveMedicineSchema } from '@/lib/validation/pharmacy';

/** What the pharmacy does with the called patient: tick each medicine, and hand them over. */
export function PharmacyWork({ current, send, isBusy }) {
  const { medicines } = current.work;
  const errorId = useId();
  const [tickedIds, setTickedIds] = useState([]);
  const { errors, finish } = useDeskForm({ schema: giveMedicineSchema, path: '/api/pharmacy', send });

  function tick(id, isTicked) {
    setTickedIds(isTicked ? [...tickedIds, id] : tickedIds.filter((each) => each !== id));
  }

  function give() {
    finish({
      stopId: current.stopId,
      medicines: medicines.map(({ id }) => ({ id, isTicked: tickedIds.includes(id) })),
    });
  }

  return (
    <>
      <div>
        <ul
          aria-describedby={errors.medicines ? errorId : undefined}
          className="divide-y divide-line border-t-3 border-ink"
        >
          {medicines.map((medicine) => (
            <MedicineRow
              key={medicine.id}
              medicine={medicine}
              isTicked={tickedIds.includes(medicine.id)}
              onTick={(isTicked) => tick(medicine.id, isTicked)}
            />
          ))}
        </ul>
        <FieldError id={errorId}>{errors.medicines}</FieldError>
      </div>
      <CallButtons
        current={current}
        send={send}
        isBusy={isBusy}
        finishLabel="Given, call next"
        onFinish={give}
      />
    </>
  );
}

function MedicineRow({ medicine, isTicked, onTick }) {
  const { name, times, days, doses } = medicine;
  return (
    <li>
      <label className="flex min-h-21 items-center gap-5 py-2 leading-tight">
        <input
          type="checkbox"
          checked={isTicked}
          onChange={(event) => onTick(event.target.checked)}
          className="size-8 shrink-0 accent-ink"
        />
        <span className="pt-1.5">
          <span className="block text-code font-bold">
            {name},{' '}
            <span className="whitespace-nowrap">
              {doses} {doses === 1 ? 'dose' : 'doses'}
            </span>
          </span>
          <span className="block first-letter:uppercase">
            {joinWithAnd(times)}, for {days} {days === 1 ? 'day' : 'days'}
          </span>
        </span>
      </label>
    </li>
  );
}
