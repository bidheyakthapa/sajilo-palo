/**
 * Calls an API route the way a browser would, but without a running website.
 * Returns the status, the data, and the cookie to send with the next call.
 */
export async function callRoute(route, { body, cookie } = {}) {
  const request = new Request('http://test/api', {
    method: body === undefined ? 'GET' : 'POST',
    headers: cookie ? { cookie } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await route(request);
  const newCookie = response.headers.get('Set-Cookie');
  return {
    status: response.status,
    body: await response.json(),
    setCookie: newCookie,
    cookie: newCookie?.split(';')[0],
  };
}
