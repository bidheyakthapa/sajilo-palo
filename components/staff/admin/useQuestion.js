import { useState } from 'react';
import { useAction } from '@/lib/api/useAction';

/**
 * Sends changes that may touch patients. The server then answers with a question and saves
 * nothing. The page shows it with QuestionDialog, and only a yes sends the change again, together
 * with the text that the admin agreed to.
 * `onSaved(data, answer)` runs when a change is really saved. `onError` is for more than the
 * message.
 * `question.answer` is the whole answer, for a page that offers more than yes and no.
 * A form calls `handleAnswer(path, data, answer)` in its onSuccess. A button calls `send`.
 */
export function useQuestion({ onSaved, onError }) {
  const [asked, setAsked] = useState(null);
  const { run, isBusy } = useAction({ onError });

  function handleAnswer(path, data, answer) {
    if (!answer.question) return onSaved(data, answer);
    setAsked({ path, data, answer });
    return undefined;
  }

  function send(path, data = {}, agreedTo) {
    return run(path, { ...data, agreedTo }, (answer) => handleAnswer(path, data, answer));
  }

  function agree() {
    const { path, data, answer } = asked;
    setAsked(null);
    send(path, data, answer.question);
  }

  const question = asked && {
    text: asked.answer.question,
    answer: asked.answer,
    onAgree: agree,
    onClose: () => setAsked(null),
  };
  return { send, handleAnswer, isBusy, question };
}
