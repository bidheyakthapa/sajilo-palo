import { testPin } from '@/db/seed/testPin';

/** A problem to show in one line, without the details of the program. */
export class DemoError extends Error {}

/** The website refused one request, and said why. The demo can go on. */
export class Refusal extends DemoError {}

/** Talks to the running website at `site`, through the same routes as the screens. */
export function connectTo(site) {
  function send(path, init) {
    return fetch(new URL(path, site), init).catch(() => {
      throw new DemoError(`The website at ${site} does not answer. Start it with npm run dev.`);
    });
  }

  async function request(path, init) {
    const response = await send(path, init);
    if (response.ok) return response;
    const answer = await response.json().catch(() => null);
    const message = answer?.error?.message ?? 'It gave no reason.';
    throw new Refusal(`${message} (${path}, error ${response.status})`);
  }

  /** Signs in a member of staff and returns what they can do: read a screen and send forms. */
  async function signIn(staffNo, name) {
    const answer = await request('/api/auth/staff-sign-in', toJson({ staffNo, pin: testPin(staffNo) }));
    const headers = { cookie: answer.headers.get('Set-Cookie').split(';')[0] };
    return {
      name,
      read: async (path) => (await request(path, { headers })).json(),
      send: async (path, data = {}) => (await request(path, toJson(data, headers))).json(),
      sendForm: async (path, data) => {
        const body = new FormData();
        for (const [key, value] of Object.entries(data)) body.append(key, value);
        return (await request(path, { method: 'POST', headers, body })).json();
      },
    };
  }

  /** Makes the website's clock show `time` from now on. At speed 0 it stands still. */
  function setClock(time, speed) {
    return request('/api/test/clock', toJson({ time: time.toISOString(), speed }));
  }

  /** Whether the website lets us move its clock. Without a time, the route changes nothing. */
  async function canMoveClock() {
    return (await send('/api/test/clock', toJson({}))).status === 400;
  }

  /** Asks for a sign-in code, as a phone does. The website saves it in its database. */
  async function askForCode(phone) {
    const answer = await request('/api/auth/send-code', toJson({ phone }));
    return (await answer.json()).codeToShow;
  }

  return { signIn, setClock, canMoveClock, askForCode };
}

function toJson(data, headers = {}) {
  const type = { 'Content-Type': 'application/json' };
  return { method: 'POST', headers: { ...headers, ...type }, body: JSON.stringify(data) };
}
