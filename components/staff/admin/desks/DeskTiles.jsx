import { useState } from 'react';
import toast from 'react-hot-toast';
import { OpenDeskDialog } from '@/components/staff/admin/desks/OpenDeskDialog';
import { PageData } from '@/components/staff/admin/PageData';
import { QuestionDialog } from '@/components/staff/admin/QuestionDialog';
import { useQuestion } from '@/components/staff/admin/useQuestion';
import { useLiveData } from '@/lib/api/useLiveData';

/** Every desk, open or closed. A press opens or closes it at once, without the Save button. */
export function DeskTiles() {
  const loaded = useLiveData('/api/admin/desks');
  const { refresh } = loaded;
  const [opening, setOpening] = useState(null);
  const { send, isBusy, question } = useQuestion({
    onSaved: () => {
      toast.success('The desk is closed.');
      return refresh();
    },
    onError: refresh,
  });

  function press(desk) {
    if (desk.staffName === null) setOpening(desk);
    else send(`/api/admin/desks/${desk.id}/close`);
  }

  return (
    <>
      <PageData loaded={loaded}>
        {({ desks }) => (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {desks.map((desk) => (
              <DeskTile key={desk.id} desk={desk} isBusy={isBusy} onPress={() => press(desk)} />
            ))}
          </div>
        )}
      </PageData>
      {opening && (
        <OpenDeskDialog desk={opening} onSaved={refresh} onClose={() => setOpening(null)} />
      )}
      <QuestionDialog question={question} agreeLabel="Close the desk" />
    </>
  );
}

function DeskTile({ desk: { name, staffName }, isBusy, onPress }) {
  const isOpen = staffName !== null;
  const look = isOpen ? 'border-ink bg-brand-soft' : 'border-chip-edge bg-white text-muted';
  return (
    <button
      type="button"
      aria-pressed={isOpen}
      // Not the browser's `disabled`, which loses the keyboard focus. A second press does nothing,
      // because useAction runs one at a time.
      aria-disabled={isBusy}
      onClick={onPress}
      className={`min-h-17 rounded-md border-2 px-4.5 pt-3 pb-1.5 text-left leading-tight hover:border-brand ${look}`}
    >
      <span className="block font-bold">{name}</span>
      <span className="block text-label">{isOpen ? `Open, ${staffName}` : 'Closed'}</span>
    </button>
  );
}
