import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';

const TIME_TO_READ = 12_000;

/**
 * Says that a button worked although its answer got lost, as soon as the screen shows someone
 * new. Without it, "look at the screen before you press again" stands above the next patient.
 * `setLost` takes { before }, the patient when the button was pressed, or null for a new press.
 */
export function useLostAnswer(current) {
  const [lost, setLost] = useState(null);
  const message = lost && describeLostAnswer(lost.before, current);

  useEffect(() => {
    if (!message) return;
    toast.dismiss();
    toast.success(message, { duration: TIME_TO_READ });
  }, [message]);

  return setLost;
}
