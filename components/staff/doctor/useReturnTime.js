import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { getJson } from '@/lib/api/request';
import { dateInNepal } from '@/lib/time/clock';

/**
 * Finds the time for "Come back in", and puts it in the form as `followUpAt`. While it looks, or
 * when it finds none, `followUpAt` is empty and the form cannot be saved.
 */
export function useReturnTime({ values, change }) {
  const [isFinding, setIsFinding] = useState(false);
  const [problem, setProblem] = useState(null);
  const [isErrorOld, setIsErrorOld] = useState(false); // the doctor has chosen again since then
  const lastSearch = useRef(0);

  async function find(fromDate) {
    lastSearch.current += 1;
    const search = lastSearch.current;
    change('followUpAt', null);
    setProblem(null);
    setIsFinding(Boolean(fromDate));
    if (!fromDate) return;

    const answer = await getJson(`/api/consult/free-time?from=${fromDate}`).catch((error) => ({
      problem: error.message,
    }));
    // The doctor has tapped something else meanwhile, so this answer is for nothing.
    if (search !== lastSearch.current) return;
    setIsFinding(false);
    if (answer.startsAt) return change('followUpAt', answer.startsAt);

    const message =
      answer.problem ?? 'We found no free time. Pick an earlier day, or choose No need.';
    setProblem(message);
    toast.error(message);
  }

  /** `comeBack` is one of COME_BACK_CHOICES. Without a `fromDate` there is nothing to find yet. */
  function choose(comeBack, fromDate) {
    setIsErrorOld(true);
    change('comeBack', comeBack);
    find(fromDate);
  }

  /** If the time was just taken, the message says so, and the form then shows the new one. */
  function handleSaveError({ code }) {
    setIsErrorOld(false);
    if (code === 'time_taken') find(dateInNepal(values.followUpAt));
  }

  /** A return visit from earlier today stays as it is. */
  function keepBooked(comeBack, bookedAt) {
    setIsErrorOld(true);
    lastSearch.current += 1; // an answer that is still on the way must not replace it
    setIsFinding(false);
    setProblem(null);
    change('comeBack', comeBack);
    change('followUpAt', bookedAt);
  }

  return { isFinding, problem, isErrorOld, choose, keepBooked, handleSaveError };
}
