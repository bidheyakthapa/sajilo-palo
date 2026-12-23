/**
 * Whether the server says that what a page shows is no longer there or can no longer change.
 * Old data is then wrong, unlike when only the connection is lost.
 */
export function isGone(error) {
  return error?.status === 404 || error?.status === 409;
}
