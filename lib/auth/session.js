/**
 * Finds who is signed in, from the cookie on the request.
 * Returns null, or a user with at least a `role`, such as { id: 7, role: 'doctor' }.
 * There are no accounts yet, so nobody is signed in. The sign-in task fills this in.
 */
export async function findSignedInUser() {
  return null;
}
