import { useState } from 'react';

/**
 * Remembers which item of the list is open. If its form has changes that are not saved, choosing
 * another one asks first. The form reports its changes to `setHasChanges`, and UnsavedDialog
 * shows `leaving`. `open` never asks. It is for an item that was just added.
 */
export function useSafeChoice() {
  const [chosenId, setChosenId] = useState(null);
  const [hasChanges, setHasChanges] = useState(false);
  const [wantedId, setWantedId] = useState(null);

  function choose(id) {
    if (hasChanges) setWantedId(id);
    else setChosenId(id);
  }

  const leaving = wantedId !== null && {
    onStay: () => setWantedId(null),
    onLeave: () => {
      setWantedId(null);
      setChosenId(wantedId);
    },
  };
  return { chosenId, choose, open: setChosenId, setHasChanges, leaving };
}
