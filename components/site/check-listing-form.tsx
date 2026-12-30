'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { askForLink, type CheckState } from '@/app/(site)/check-your-listing/actions';
import { useStarted } from './use-started';

const claim = <Link href="/list" className="font-semibold text-sea underline hover:text-brand">find your business and claim it</Link>;

export function CheckListingForm() {
  const [state, action, pending] = useActionState<CheckState, FormData>(askForLink, null);
  const started = useStarted();
  if (state?.ok)
    return (
      <div role="status" className="space-y-3 rounded-lg bg-white p-6 text-harbour ring-1 ring-harbour/10">
        <p className="font-display text-xl font-semibold text-ink">Check your inbox</p>
        <p className="text-sm leading-relaxed">If {state.email} is the address on a listing in the guide, a link to sign in is on its way. It works once, for about an hour.</p>
        <p className="text-sm leading-relaxed">Nothing after a few minutes? Your listing may have a different address: {claim}, and we will set you up.</p>
      </div>
    );
  const error = state && !state.ok ? state.error : null;
  return (
    <form action={action} className="relative" noValidate>
      <input type="hidden" name="started" value={started} />
      {/* Left empty by people, who never see it. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website_url" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <label htmlFor="check-email" className="block text-sm font-semibold text-ink">Your business’s email address</label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id="check-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          defaultValue={state && !state.ok ? state.email : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'check-error' : undefined}
          className="min-w-0 flex-1 rounded-md border border-harbour/20 bg-white px-3 py-2.5 text-base text-ink outline-none transition focus:border-sea focus:ring-2 focus:ring-sea/20"
        />
        <button type="submit" disabled={pending} className="shrink-0 rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-harbour disabled:opacity-60">
          {pending ? 'Sending…' : 'Email me a link'}
        </button>
      </div>
      {error && <p id="check-error" role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-4 text-sm text-harbour/70">Not sure which address we have? You can also {claim}.</p>
    </form>
  );
}
