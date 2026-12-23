/**
 * Sends a button press and then shows the new state. Returns the error if there was one.
 * `before` is the patient on the screen, and `setLost` comes from useLostAnswer.
 *
 * Every error is remembered, not only a lost answer. If the screen could not be loaded either, the
 * same patient is still there, and a second press is refused because the first one had worked.
 * The next patient then appears under "try again".
 */
export async function sendFromDesk({ run, refresh, before, setLost }, path, body, onSuccess) {
  const error = await run(path, body, (answer) => {
    setLost(null); // before the refresh, because this patient leaves for a known reason
    onSuccess?.(answer);
    return refresh();
  });
  if (error) setLost({ before });
  return error;
}
