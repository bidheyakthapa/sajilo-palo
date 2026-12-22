import { SignedOutNotice } from '@/components/auth/SignedOutNotice';
import { Toasts } from '@/components/ui/Toasts';
import './globals.css';

export const metadata = {
  title: 'Sajilo Palo',
  description: 'Take a number at Sajilo Hospital and see when your turn is likely.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        {children}
        <SignedOutNotice />
        <Toasts />
      </body>
    </html>
  );
}
