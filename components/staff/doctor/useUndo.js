import { useEffect, useState } from 'react';
import { forgetNotes } from '@/components/staff/doctor/savedNotes';
import { UNDO_SECONDS } from '@/lib/undoTime';

/**
 * Remembers the last saved visit for a few seconds, so that it can be taken back.
 * `saved` is the message to show. After an undo, `draft` holds everything that was typed, and
 * the form of that patient starts with it. `undoCount` changes then, to give them a fresh form.
 */
export function useUndo({ run, refresh }) {
  const [saved, setSaved] = useState(null); // { stopId, text, values }
  const [draft, setDraft] = useState(null);
  const [undoCount, setUndoCount] = useState(0);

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

  async function undo() {
    const error = await run('/api/consult/undo', { stopId: saved.stopId }, () => {
      // The visit opens again, where Enter does nothing. So UndoBar need not hold the focus, and
      // Enter still starts the next patient after the next save.
      document.activeElement?.blur();
      setDraft(saved.values);
      setUndoCount((count) => count + 1);
      setSaved(null);
      return refresh();
    });
    // The message says why. Pressing Undo again could not work.
    if (error?.code === 'too_late') setSaved(null);
  }

  return { saved, draft, undoCount, rememberSave, undo };
}
