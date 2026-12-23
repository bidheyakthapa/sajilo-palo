import { TestList } from '@/components/staff/doctor/TestList';

/** The reports that the patient came back with. */
export function ReportsOfVisit({ reports }) {
  if (reports.length === 0) return null;
  return (
    <section className="border-t-3 border-ink pt-3">
      <h2 className="font-bold">Reports</h2>
      <TestList tests={reports} />
    </section>
  );
}
