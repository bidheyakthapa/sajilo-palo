import { useState } from 'react';
import { useAction } from '@/lib/api/useAction';

/**
 * Sends changes that may touch patients. The server then answers with a question and saves
 * nothing. The page shows it with QuestionDialog, and only a yes sends the change again, together
 * with the text that the admin agreed to.
 * `onSaved` runs when a change is really saved. `onError` is for more than the message.
 * A form calls `handleAnswer(path, data, answer)` in its onSuccess. A button calls `send`.
 */
export function useQuestion({ onSaved, onError }) {
  const [asked, setAsked] = useState(null);
  const { run, isBusy } = useAction({ onError });

  function handleAnswer(path, data, answer) {
    if (!answer.question) return onSaved(data);
    setAsked({ path, data, text: answer.question });
    return undefined;
  }

  function send(path, data = {}) {
    return run(path, data, (answer) => handleAnswer(path, data, answer));
  }

  function agree() {
    const { path, data, text } = asked;
    setAsked(null);
    send(path, { ...data, agreedTo: text });
  }

  const question = asked && { text: asked.text, onAgree: agree, onClose: () => setAsked(null) };
  return { send, handleAnswer, isBusy, question };
}
