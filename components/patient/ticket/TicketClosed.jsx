import { Button } from '@/components/ui/Button';

const MESSAGES = {
  missed: {
    title: 'You missed your turn',
    text: 'Please go to reception. They can put you back in the line with the same number.',
  },
  cancelled: { title: 'This visit is cancelled', text: 'You can take a new number any time.' },
  done: { title: 'This visit is finished', text: 'We wish you good health.' },
  waiting_report: { title: 'Your report is not ready yet', text: 'You can go home now.' },
};

/** A ticket that is no longer in any line. */
export function TicketClosed({ ticket }) {
  const { title, text } = MESSAGES[ticket.status];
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
