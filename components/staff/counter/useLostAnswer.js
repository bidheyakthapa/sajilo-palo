import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { describeLostAnswer } from '@/components/staff/counter/describeLostAnswer';

const TIME_TO_READ = 12_000;

/**
 * After a press without a good answer, says who left the desk, as soon as the screen shows someone
 * new. Without it, "press again" or "try again" stands above the next patient.
 * `setLost` takes { before }, the patient when the button was pressed, or null.
 */
export function useLostAnswer(current) {
  const [lost, setLost] = useState(null);
  const said = useRef(null); // each press is spoken of once, not again when the next patient leaves
  const message = lost && describeLostAnswer(lost.before, current);

  useEffect(() => {
    if (!message || said.current === lost) return;
    said.current = lost;
    toast.dismiss();
    toast(message, { duration: TIME_TO_READ });
  }, [message, lost]);

  return setLost;
}
