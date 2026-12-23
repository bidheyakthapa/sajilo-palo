'use client';

import { useSyncExternalStore } from 'react';

/**
 * False on the page as the server sent it, and true once its script runs. Until then no handler
 * hears a click. A part that is drawn later, by the script itself, is ready from the start.
 */
export function useIsReady() {
  return useSyncExternalStore(neverChanges, () => true, () => false);
}

function neverChanges() {
  return () => {};
}
