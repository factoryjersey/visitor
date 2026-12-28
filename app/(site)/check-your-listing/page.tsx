import type { Metadata } from 'next';
import { CheckListingForm } from '@/components/site/check-listing-form';

export const metadata: Metadata = {
  title: 'Check your listing',
  description: 'In the Jersey visitor guide? Sign in by email to check your listing and put anything right.',
  alternates: { canonical: '/check-your-listing' },
};

/** Where the emails to businesses in the guide send them: type the address, get a link, check the listing. */
export default function CheckYourListingPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-14">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand">For businesses in the guide</p>
      <h1 className="mt-2 font-display text-3xl font-bold text-ink md:text-4xl">Check your listing</h1>
      <p className="mt-3 leading-relaxed text-harbour/80">
        See your listing as visitors do, and put right your picture, contact details, opening times and words. Type the email address your listing
        shows and we will send you a link to sign in. No password needed.
      </p>
      <div className="mt-8">
        <CheckListingForm />
      </div>
    </div>
  );
}
