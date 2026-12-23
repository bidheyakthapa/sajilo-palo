/**
 * Whether asking the server again can help: after a lost connection or a problem on its side.
 * If it says that something does not exist, the answer will always be the same.
 */
export function canTryAgain({ status }) {
  return status === 0 || status >= 500;
}
