import toast from 'react-hot-toast';
import { DepartmentTable } from '@/components/staff/admin/setup/DepartmentTable';
import { RuleSelect } from '@/components/staff/admin/setup/RuleSelect';
import { Button } from '@/components/ui/Button';
import { useForm } from '@/lib/api/useForm';
import { HOSPITAL_RULES, LAB_DAYS, setupSchema } from '@/lib/validation/admin/setup';

/**
 * All numbers of the page, which are saved together. It has no box of its own, so its two sides
 * are columns of the page.
 */
export function SetupForm({ setup, onOutdated }) {
  const form = useForm({
    schema: setupSchema,
    path: '/api/admin/setup',
    startValues: setup,
    onSuccess: ({ version }) => {
      toast.success('Saved. The new rules count from now on.');
      form.change('version', version);
      form.unlock();
    },
    onError: ({ code }) => {
      if (code === 'changed_by_other') onOutdated();
    },
  });
  const { values, errors, change, formProps, isSending } = form;

  function changeTest(id, usualDays) {
    change('tests', values.tests.map((each) => (each.id === id ? { ...each, usualDays } : each)));
  }

  return (
    <form {...formProps} className="contents">
      <section className="flex min-w-0 flex-col gap-4">
        <h1 className="text-heading font-bold">Departments</h1>
        <DepartmentTable
          departments={values.departments}
          errors={errors}
          onChange={(departments) => change('departments', departments)}
        />
      </section>
      <section className="flex min-w-0 flex-col border-line lg:row-span-2 lg:border-l lg:pl-11">
        <h2 className="mb-2.5 text-heading font-bold">Queue rules</h2>
        {HOSPITAL_RULES.map(({ key, label, unit, choices }) => (
          <RuleSelect
            key={key}
            label={label}
            options={choices.map((value) => ({ value, label: describeChoice(value, unit) }))}
            value={values.rules[key]}
            error={errors[`rules.${key}`]}
            onChange={(value) => change('rules', { ...values.rules, [key]: value })}
          />
        ))}
        <p className="border-t border-line pt-2 text-label text-muted">
          People who are already in a line keep their place.
        </p>
        <h2 className="mt-6 mb-2.5 text-heading font-bold">Lab tests are ready in</h2>
        {values.tests.map(({ id, name, usualDays }, index) => (
          <RuleSelect
            key={id}
            label={name}
            options={LAB_DAYS.map((value) => ({ value, label: describeLabDays(value) }))}
            value={usualDays}
            error={errors[`tests.${index}.usualDays`]}
            onChange={(value) => changeTest(id, value)}
          />
        ))}
        <div className="mt-6">
          <Button type="submit" disabled={isSending}>
            Save
          </Button>
        </div>
      </section>
    </form>
  );
}

/** '20 min', '1 place' or 'No days'. */
function describeChoice(value, unit) {
  if (value === 0) return unit === 'min' ? 'None' : `No ${unit}`;
  return value === 1 ? `1 ${unit.replace(/s$/, '')}` : `${value} ${unit}`;
}

function describeLabDays(days) {
  return days === 0 ? 'Same day' : describeChoice(days, 'days');
}
