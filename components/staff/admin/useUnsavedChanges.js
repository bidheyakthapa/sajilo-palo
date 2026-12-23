import { useEffect, useState } from 'react';

/**
 * Tells the page whether a form has changes that are not saved. `values` are those in the boxes,
 * and `onChanged` is a state setter of the page. Returns a function to call with the saved values.
 */
export function useUnsavedChanges(values, onChanged) {
  const [saved, setSaved] = useState(values);
  const hasChanges = JSON.stringify(values) !== JSON.stringify(saved);

  useEffect(() => {
    onChanged(hasChanges);
    return () => onChanged(false); // another form takes its place, and that one is new
  }, [hasChanges, onChanged]);

  return setSaved;
}
