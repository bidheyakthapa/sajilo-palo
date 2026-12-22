'use client';

import { Button } from '@/components/ui/Button';
import { PageHeading } from '@/components/ui/PageHeading';

/** Next.js shows this when a page crashes. `retry` draws the page again. */
export default function ErrorPage({ retry }) {
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <PageHeading title="Something went wrong" />
      <p className="mt-3 mb-8" role="alert">
        This page could not be shown. If it happens again, please ask at reception.
      </p>
      <Button onClick={() => retry()}>Try again</Button>
    </main>
  );
}
