/** For how long a doctor can take back a saved visit. */
export const UNDO_SECONDS = 10;

/**
 * Whether a visit that was saved at `savedAt` can no longer be taken back.
 * Until then, nothing that the doctor wrote may show on the patient's phone.
 */
export function isUndoOver(savedAt, now) {
  return new Date(now) - new Date(savedAt) > UNDO_SECONDS * 1000;
}

/** Visits saved at this moment or later can still be taken back. */
export function startOfUndoTime(now) {
  return new Date(new Date(now) - UNDO_SECONDS * 1000);
}
