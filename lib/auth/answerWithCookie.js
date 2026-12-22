/** Sends data together with the session cookie. Without a cookie it sends only the data. */
export function answerWithCookie({ cookie, ...data }) {
  return Response.json(data, { headers: cookie ? { 'Set-Cookie': cookie } : {} });
}
