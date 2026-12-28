import '@fontsource-variable/google-sans-flex/wdth.css';
import type { Metadata } from 'next';
import Link from 'next/link';
import { ListingForm } from '@/components/account/listing-form';
import { formDefaults, formOptions } from '@/components/account/form-setup';
import { Wordmark } from '@/components/site/wordmark';
import { BookSpace } from '@/components/book-space';
import { VenueEditor } from '@/components/venue-editor';
import { JERSEY_PARISHES } from '@/lib/account-paths';
import type { Image, Place } from '@/lib/db/schema';
import { guideVenue } from '@/lib/domain/guide-entry';
import { webImage } from '@/lib/domain/images';
import { linkByToken, linkedListings, markOpened, type LinkedRow } from '@/lib/listing-links';
import { openChange, titleOf } from '@/lib/listings';
import { one, type SearchParams } from '@/lib/params';
import { detailsOf, upcomingEditions } from '@/lib/proofs';

export const dynamic = 'force-dynamic';
// The link is the key: it is not sent on to the picture hosts in a Referer.
export const metadata: Metadata = { title: 'Your listing', robots: { index: false, follow: false }, referrer: 'no-referrer' };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 text-harbour">
      <header className="border-b border-harbour/10 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-4"><Wordmark /></div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}

/**
 * A business's listing, opened from the link in its email with no sign-in:
 * to check, put right (staff see every change first), and then see the
 * bigger spaces. A business with several picks which.
 */
export default async function LinkedListingPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: SearchParams }) {
  const { token } = await params;
  const link = await linkByToken(token);
  const listings = link ? await linkedListings(link) : [];
  if (!link || !listings.length)
    return (
      <Shell>
        <div className="mx-auto max-w-xl rounded-lg bg-white p-8 text-center ring-1 ring-harbour/10">
          <h1 className="font-display text-2xl font-semibold text-ink">This link has closed</h1>
          <p className="mt-2 text-harbour/75">
            You can still <Link href="/check-your-listing" className="font-semibold text-sea underline hover:text-brand">sign in by email to check your listing</Link>, or reply to the email it came in and we will help.
          </p>
        </div>
      </Shell>
    );
  if (!link.openedAt) await markOpened(link.id);

  const wanted = one((await searchParams).l);
  const chosen = listings.length === 1 ? listings[0]! : listings.find((l) => l.row.id === wanted);
  if (!chosen)
    return (
      <Shell>
        <h1 className="font-display text-3xl font-semibold text-ink">{link.name}</h1>
        <p className="mt-2 max-w-2xl text-harbour/75">Your listings with us. Choose one to check it and put anything right.</p>
        <ul className="mt-6 max-w-2xl divide-y divide-harbour/10 rounded-lg bg-white ring-1 ring-harbour/10">
          {listings.map((l) => (
            <li key={l.row.id}>
              <Link href={`/listing/${token}?l=${l.row.id}`} className="flex items-baseline justify-between gap-4 px-4 py-3 font-medium text-ink hover:text-brand">
                {titleOf(l.row)} <span className="text-xs font-normal text-harbour/60">{l.kind === 'venue' ? 'Venue' : 'Tour'}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Shell>
    );

  return (
    <Shell>
      {listings.length > 1 && <Link href={`/listing/${token}`} className="text-sm text-harbour/60 hover:underline">← All your listings</Link>}
      <h1 className="mt-1 font-display text-3xl font-semibold text-ink">{titleOf(chosen.row)}</h1>
      <p className="mt-2 max-w-2xl text-harbour/75">This is your listing with us. Check your {chosen.kind === 'venue' ? 'picture, contact details, opening times and words' : 'details and words'}, and put anything right. We look at every change before it goes live.</p>
      <div className="mt-8"><Editor of={chosen} token={token} business={link.name} email={link.email} /></div>
    </Shell>
  );
}

async function Editor({ of, token, business, email }: { of: LinkedRow; token: string; business: string; email: string }) {
  const change = await openChange(of.kind, of.row.id);
  const changes = change?.changes ?? {};
  if (of.kind === 'experience')
    return (
      <div className="space-y-8">
        {change && <p className="max-w-3xl rounded border border-stone-200 bg-white px-3 py-2 text-sm">Your last change is waiting for us to check it.</p>}
        <ListingForm
          kind="experience"
          id={of.row.id}
          linkToken={token}
          defaults={formDefaults('experience', { ...of.row, ...changes })}
          options={await formOptions('experience', '')}
          parishes={JERSEY_PARISHES}
          submitLabel="Done checking"
        />
        <BookSpace kind="experience" listingId={of.row.id} linkToken={token} business={business} email={email} editions={upcomingEditions()} />
      </div>
    );
  const details = detailsOf(of.row);
  const image = (changes.headerImage as Image | undefined) ?? of.row.headerImage;
  // A change still waiting shows as they left it, so another builds on it.
  const waiting = Object.fromEntries(Object.entries(changes).filter(([k]) => k in details));
  return (
    <VenueEditor
      editions={upcomingEditions()}
      bookingEmail={email}
      listingId={of.row.id}
      linkToken={token}
      inGuide={of.row.inclusion === 'included'}
      name={of.row.name}
      venue={guideVenue({ ...of.row, listingSize: 'listing' } as Place)}
      booked={null}
      picture={image ? webImage(image, 900, 600) : ''}
      details={{ ...details, ...waiting }}
      printCopy=""
      answered={change ? 'changes' : null}
    />
  );
}
