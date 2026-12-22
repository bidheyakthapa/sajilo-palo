import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';

export default function NotFoundPage() {
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <PageHeading title="We could not find this page" />
      <p className="mt-3 mb-8">The link may be old, or the address may have a typing mistake.</p>
      <Button href="/" arrow>
        Go to the first page
      </Button>
    </main>
  );
}
