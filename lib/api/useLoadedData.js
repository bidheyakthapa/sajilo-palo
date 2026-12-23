'use client';

import { useCallback, useEffect, useState } from 'react';
import { getJson } from '@/lib/api/request';

/**
 * Loads data once, for a page with a form. Refreshing every 5 seconds would change the boxes while
 * someone types.
 * - `refresh` loads it again after a save. An open form keeps its boxes and the keyboard focus.
 * - `startAgain` also gives the forms the new values, when someone else changed them. For that,
 *   put `round` in the key of each form.
 */
export function useLoadedData(path) {
  const [loaded, setLoaded] = useState({});
  const [round, setRound] = useState(0);

  const refresh = useCallback(
    () =>
      getJson(path).then(
        (data) => setLoaded({ data }),
        (error) => setLoaded(({ data }) => ({ data, error })),
      ),
    [path],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function startAgain() {
    await refresh();
    setRound((current) => current + 1);
  }

  return { ...loaded, refresh, startAgain, round };
}
