'use client';

import useSWR from 'swr';
import { getJson } from '@/lib/api/request';

const REFRESH_EVERY = 5000;

/**
 * Loads data and asks for it again every 5 seconds.
 * If a refresh fails, `error` is set and `data` keeps the last good answer.
 * Call `refresh` after an action, to see the change at once.
 * With `keepOldData`, a new path shows the old answer until its own arrives, for a search box.
 */
export function useLiveData(path, { keepOldData = false } = {}) {
  const { data, error, isLoading, mutate } = useSWR(path, getJson, {
    refreshInterval: REFRESH_EVERY,
    // Keep asking without a network too. It fails, and then the page can say so.
    refreshWhenOffline: true,
    onErrorRetry: tryAgainSoon,
    keepPreviousData: keepOldData,
  });
  return { data, error, isLoading, refresh: () => mutate() };
}

// SWR waits longer after each failure, up to many minutes. A waiting patient needs
// the page to recover as soon as the network is back.
function tryAgainSoon(error, path, settings, revalidate, { retryCount }) {
  setTimeout(() => revalidate({ retryCount }), REFRESH_EVERY);
}
