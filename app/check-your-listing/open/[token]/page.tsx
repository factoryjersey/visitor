import type { Metadata } from 'next';
import Link from 'next/link';
import { Wordmark } from '@/components/site/wordmark';
import { openListing } from './actions';

export const dynamic = 'force-dynamic';
// The link is the key: it is not sent on in a Referer.
export const metadata: Metadata = { title: 'Check your listing', robots: { index: false, follow: false }, referrer: 'no-referrer' };

/** The emailed link: a page with a button, as mail scanners open every link and this one works once. */
export default async function OpenListingPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ expired?: string }> }) {
  const { token } = await params;
  const { expired } = await searchParams;
  return (
    <div className="min-h-screen bg-stone-50 text-harbour">
      <header className="border-b border-harbour/10 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4"><Wordmark /></div>
      </header>
      <main className="mx-auto max-w-xl px-4 py-14 text-center">
        {expired ? (
          <>
            <h1 className="font-display text-3xl font-semibold text-ink">This link no longer works</h1>
            <p className="mt-3 text-harbour/75">Each link works once, for about an hour.</p>
            <p className="mt-6"><Link href="/check-your-listing" className="rounded-full bg-harbour px-6 py-3 font-semibold text-white hover:bg-sea">Get a new link</Link></p>
          </>
        ) : (
          <>
            <h1 className="font-display text-3xl font-semibold text-ink">Check your listing</h1>
            <p className="mt-3 text-harbour/75">Look over how visitors see you, and put anything right.</p>
            <form action={openListing} className="mt-6">
              <input type="hidden" name="token" value={token} />
              <button type="submit" className="rounded-full bg-harbour px-6 py-3 font-semibold text-white hover:bg-sea">Sign in to my listing</button>
            </form>
          </>
        )}
      </main>
    </div>
  );
}
