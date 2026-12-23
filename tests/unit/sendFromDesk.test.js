import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';
import { sendFromDesk } from '@/components/staff/counter/sendFromDesk';
import { useAction } from '@/lib/api/useAction';

const HARI = { stopId: 1, code: 'M1' };
const KIRAN = { stopId: 2, code: 'M2' };

/** A desk with the real `run`. `press` answers with the next one of `answers`. */
function openDesk(t, { current, answers, reloads }) {
  const desk = { current, lost: null };
  // Each reload shows this patient, or fails and leaves the old one.
  const refresh = async () => {
    const next = reloads.shift();
    if (next !== 'fails') desk.current = next;
  };
  const setLost = (lost) => {
    desk.lost = lost;
  };
  let action;
  function Desk() {
    action = useAction({ onError: refresh });
    return null;
  }
  renderToString(createElement(Desk));
  t.mock.method(globalThis, 'fetch', async () => answers.shift()());

  desk.press = () =>
    sendFromDesk({ run: action.run, refresh, before: desk.current, setLost }, '/api/payment', {});
  desk.sentence = () => desk.lost && describeLostAnswer(desk.lost.before, desk.current);
  return desk;
}

const good = () => Response.json({ code: 'M1' });
const lost = () => {
  throw new TypeError('connection reset');
};
const refused = (code) => () =>
  Response.json({ error: { code, message: 'Try again' } }, { status: 409 });

test('the answer and the reload are lost, and the second press is refused', async (t) => {
  const answers = [lost, refused('changed_meanwhile')];
  const desk = openDesk(t, { current: HARI, answers, reloads: ['fails', KIRAN] });

  await desk.press();
  assert.equal(desk.current, HARI);
  assert.equal(desk.sentence(), null);

  await desk.press();
  assert.equal(desk.sentence(), 'M1 is not at your desk any more. This is M2 now.');
});

test('the same after "Call next", when nobody was at the desk', async (t) => {
  const answers = [lost, refused('finish_first')];
  const desk = openDesk(t, { current: null, answers, reloads: ['fails', KIRAN] });
  await desk.press();
  await desk.press();
  assert.equal(desk.sentence(), 'M2 is at your desk now.');
});

test('a good answer to the second press leaves nothing to say', async (t) => {
  const desk = openDesk(t, { current: HARI, answers: [lost, good], reloads: ['fails', KIRAN] });
  await desk.press();
  await desk.press();
  assert.equal(desk.current, KIRAN);
  assert.equal(desk.lost, null);
});
