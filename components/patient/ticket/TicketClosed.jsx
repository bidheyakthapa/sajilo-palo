import { Button } from '@/components/ui/Button';
import { formatDayAndDate, formatTime } from '@/lib/time/clock';

const MESSAGES = {
  missed: {
    title: 'You missed your turn',
    text: 'Please go to reception. They can put you back in the line with the same number.',
  },
  cancelled: { title: 'This visit is cancelled', text: 'You can take a new number any time.' },
  waiting_report: { title: 'Your report is not ready yet', text: 'You can go home now.' },
};

/** A ticket that is no longer in any line. A finished one shows the summary instead. */
export function TicketClosed({ ticket }) {
  const { title, text } = ticket.bookedFor ? describeBooked(ticket) : MESSAGES[ticket.status];
  return (
    <>
      <p className="mt-4 text-title font-bold text-balance">{title}</p>
      <p className="mt-3">{text}</p>
      <div className="mt-auto pt-8">
        <Button href="/patient" arrow>
          Go to the home page
        </Button>
      </div>
    </>
  );
}

/** They chose another day, here or at reception. A new number now would cost a ticket. */
function describeBooked({ bookedFor }) {
  return {
    title: `You are booked for ${formatDayAndDate(bookedFor)}, ${formatTime(bookedFor)}`,
    text: 'Take a new number when you come that day. You do not need one before.',
  };
}
