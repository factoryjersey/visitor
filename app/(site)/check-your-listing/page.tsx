import type { Metadata } from 'next';
import { BOOKINGS_EMAIL } from '@/lib/domain/ratecard';
import { Ratecard } from '@/components/ratecard';
import { SpacePictures } from '@/components/space-pictures';
import { CheckListingForm } from '@/components/site/check-listing-form';

export const metadata: Metadata = {
  title: 'Check your listing',
  description: 'In the Jersey visitor guide? Sign in by email to check your listing and put anything right.',
  alternates: { canonical: '/check-your-listing' },
};

/** Where the emails to businesses in the guide send them: type the address, get a link, check the listing. */
export default function CheckYourListingPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      {/* The guide itself beside the words: by the heading on a phone, the height of the form on a computer. */}
      <div className="mx-auto grid max-w-4xl grid-cols-[minmax(0,1fr)_auto] items-start gap-x-5 md:grid-rows-[auto_1fr] md:gap-x-16">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">For businesses in the guide</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink md:text-4xl">Check your listing</h1>
        </div>
        <img
          src="/guide/winter-2026.webp"
          alt="The cover of the Winter 2026/27 Visitor Guide"
          width={356}
          height={512}
          className="h-auto w-24 rotate-2 rounded-[3px] shadow-lg ring-1 ring-black/10 md:row-span-2 md:w-52"
        />
        <div className="col-span-2 mt-4 md:col-span-1 md:mt-3">
          <p className="leading-relaxed text-harbour/80">
            See your listing as visitors do, and put right your picture, contact details, opening times and words. Type the email address your
            listing shows and we will send you a link to sign in. No password needed.
          </p>
          <div className="mt-8">
            <CheckListingForm />
          </div>
        </div>
      </div>
      <section id="book" className="mt-14 scroll-mt-6 border-t border-harbour/10 pt-8">
        <h2 className="font-display text-2xl font-semibold text-ink">Book space in the guide</h2>
        <p className="mt-1 max-w-2xl text-sm text-harbour/75">
          Sign in above and you can book from your listing’s page. Not in the guide yet? Email <a href={`mailto:${BOOKINGS_EMAIL}`} className="font-semibold text-sea underline hover:text-brand">{BOOKINGS_EMAIL}</a>.
        </p>
        <div className="mt-5"><SpacePictures /></div>
        <div className="mt-8"><Ratecard /></div>
        <p className="mt-2 text-xs text-harbour/55">Totals for the seasons booked, before 5% GST. Annual is four seasons; monthly is by direct debit over 12 months.</p>
      </section>
    </div>
  );
}
