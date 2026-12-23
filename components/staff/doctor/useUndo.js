import { useEffect, useState } from 'react';
import { forgetNotes } from '@/components/staff/doctor/savedNotes';
import { UNDO_SECONDS } from '@/lib/undoTime';

/**
 * Remembers the last saved visit for a few seconds, so that it can be taken back.
 * `saved` is the message to show. After an undo, `draft` holds everything that was typed, and
 * the form of that patient starts with it.
 */
export function useUndo({ run, refresh }) {
  const [saved, setSaved] = useState(null); // { stopId, text, values }
  const [draft, setDraft] = useState(null);

  useEffect(() => {
    if (!saved) return undefined;
    const timer = setTimeout(() => setSaved(null), UNDO_SECONDS * 1000);
    return () => clearTimeout(timer);
  }, [saved]);

  function rememberSave({ stopId, firstName, goTo }, values) {
    const text = goTo === 'home' ? `${firstName} can go home.` : `${firstName} goes to ${goTo}.`;
    forgetNotes();
    setSaved({ stopId, text, values });
    setDraft(null);
    refresh();
  }

  function undo() {
    run('/api/consult/undo', { stopId: saved.stopId }, () => {
      setDraft(saved.values);
      setSaved(null);
      return refresh();
    });
  }

  return { saved, draft, rememberSave, undo };
}
