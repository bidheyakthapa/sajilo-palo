import { ErrorState, Loading } from '@/components/ui/ScreenStates';

/**
 * Shows a page when its data is here, and says so while it loads or when it fails. `loaded` comes
 * from useLoadedData or useLiveData. `children` is a function that receives the data.
 */
export function PageData({ loaded, children }) {
  const { data, error, refresh } = loaded;
  if (data) return children(data);
  return error ? <ErrorState message={error.message} onRetry={refresh} /> : <Loading />;
}
