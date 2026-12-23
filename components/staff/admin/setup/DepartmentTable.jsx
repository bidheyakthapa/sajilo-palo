import { Field } from '@/components/ui/Field';

const COLUMNS = ['Department', 'Ticket fee, Rs', 'Bookings a day'];

/** What a ticket costs in each clinic, and how many booked visits one doctor takes in a day. */
export function DepartmentTable({ departments, errors, onChange }) {
  function changeOne(id, change) {
    onChange(departments.map((each) => (each.id === id ? { ...each, ...change } : each)));
  }

  return (
    <div>
      <table className="w-full border-t-3 border-ink text-left">
        <thead>
          <tr className="border-b border-line text-label text-muted">
            {COLUMNS.map((name) => (
              <th key={name} scope="col" className="w-1/3 pt-3 pr-5 pb-2.5 font-semibold">
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {departments.map(({ id, name, ticketFee, dailyLimit }, index) => (
            <tr key={id} className="border-b border-line align-top">
              <th scope="row" className="pt-4 pr-5 font-bold">
                {name}
              </th>
              <td className="py-1.5 pr-5">
                <Field
                  compact
                  label={`${name} ticket fee in rupees`}
                  inputMode="numeric"
                  value={ticketFee}
                  error={errors[`departments.${index}.ticketFee`]}
                  onChange={(event) => changeOne(id, { ticketFee: event.target.value })}
                />
              </td>
              <td className="py-1.5 pr-5">
                <Field
                  compact
                  label={`${name} bookings a day`}
                  inputMode="numeric"
                  value={dailyLimit}
                  error={errors[`departments.${index}.dailyLimit`]}
                  onChange={(event) => changeOne(id, { dailyLimit: event.target.value })}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="pt-2 text-label text-muted">
        A new fee counts from the next number that is given. Bookings a day are for one doctor,
        together with follow-ups.
      </p>
    </div>
  );
}
