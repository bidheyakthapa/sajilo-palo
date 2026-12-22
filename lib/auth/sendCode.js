/**
 * Delivers a sign-in code to a person. It is shown on their screen, because no SMS is sent.
 * To send a real SMS, send it to `phone` here and return an empty object.
 */
export async function sendCode(phone, code) {
  return { codeToShow: code };
}
