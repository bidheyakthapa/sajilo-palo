import { firstName } from '@/lib/firstName';

/**
 * The message about a number that was just printed. `note` is a sentence that comes first.
 * Undo takes back the check-in, so it is offered only for a number that is new. One that existed
 * already may belong to somebody else with the same name.
 */
export function describePrinted({ ticketId, code, patientName, goTo, existedBefore }, note = '') {
  return {
    text: `${note}${code} printed. Send ${firstName(patientName)} to ${goTo}.`,
    undo: existedBefore ? null : { path: `/api/reception/tickets/${ticketId}/undo` },
    isPrinted: true,
  };
}
