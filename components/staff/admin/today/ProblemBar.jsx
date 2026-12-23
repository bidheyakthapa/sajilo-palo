import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/Button';

/** Something that needs attention, with a button when a closed desk could help. */
export function ProblemBar({ problem: { title, detail, desk }, onOpenDesk }) {
  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-4 gap-y-2.5 rounded-md bg-brand-soft py-3 pr-3.5 pl-5.5"
    >
      <TriangleAlert aria-hidden="true" size={30} className="shrink-0" />
      <p className="grow basis-80 pt-1">
        <strong>{title}</strong> {detail}
      </p>
      {desk && (
        <div>
          <Button look="outline" size="small" onClick={onOpenDesk}>
            {desk.label}
          </Button>
        </div>
      )}
    </div>
  );
}
