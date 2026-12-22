/**
 * Calls an API route the way a browser would, but without a running website.
 * `params` are the parts in the address, such as { id: 14 }. `search` is what follows the '?'.
 * Returns the status, the data, and the cookie to send with the next call.
 */
export async function callRoute(route, options = {}) {
  const { body, cookie, params = {}, search = '' } = options;
  const { method = body === undefined ? 'GET' : 'POST' } = options;
  const request = new Request(`http://test/api?${search}`, {
    method,
    headers: cookie ? { cookie } : {},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const response = await route(request, { params: Promise.resolve(params) });
  const newCookie = response.headers.get('Set-Cookie');
  return {
    status: response.status,
    body: await response.json(),
    setCookie: newCookie,
    cookie: newCookie?.split(';')[0],
  };
}
