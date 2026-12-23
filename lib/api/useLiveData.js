'use client';

import useSWR from 'swr';
import { getJson } from '@/lib/api/request';

const REFRESH_EVERY = 5000;

/**
 * Loads data and asks for it again every 5 seconds.
 * If a refresh fails, `error` is set and `data` keeps the last good answer.
 * Call `refresh` after an action, to see the change at once.
 * With `keepOldData`, a new path gives the old answer until its own arrives, and longer if that
 * fails. Then `isOld` is true, so that a page never shows it as the answer to the new question.
 */
export function useLiveData(path, { keepOldData = false } = {}) {
  const { data: loaded, error, isLoading, mutate } = useSWR(path, loadFrom, {
    refreshInterval: REFRESH_EVERY,
    // Keep asking without a network too. It fails, and then the page can say so.
    refreshWhenOffline: true,
    onErrorRetry: tryAgainSoon,
    keepPreviousData: keepOldData,
  });
  const isOld = loaded !== undefined && loaded.path !== path;
  return { data: loaded?.answer, isOld, error, isLoading, refresh: () => mutate() };
}

/** Keeps the path beside the answer, to know later which question it belongs to. */
async function loadFrom(path) {
  return { path, answer: await getJson(path) };
}

// SWR waits longer after each failure, up to many minutes. A waiting patient needs
// the page to recover as soon as the network is back.
function tryAgainSoon(error, path, settings, revalidate, { retryCount }) {
  setTimeout(() => revalidate({ retryCount }), REFRESH_EVERY);
}
