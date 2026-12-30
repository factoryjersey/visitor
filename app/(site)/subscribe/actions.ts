'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { signupCheck } from '@/lib/domain/signup-check';
import { confirmSubscription, subscribe, unsubscribe } from '@/lib/subscribers';

export type SubscribeState = { ok: true } | { ok: false; error: string; email: string } | null;

const schema = z.object({
  email: z.string().trim().email('That does not look like an email address').max(200),
  source: z.enum(['popover', 'page', 'footer']).catch('page'),
});

export async function subscribeAction(_prev: SubscribeState, form: FormData): Promise<SubscribeState> {
  const email = String(form.get('email') ?? '');
  const check = signupCheck({ trap: form.get('website_url'), started: form.get('started'), now: Date.now() });
  // A bot is told all is well. A form whose scripts did not run may be a person's, so they are told.
  if (check === 'bot') return { ok: true };
  if (check === 'no-script') return { ok: false, error: 'The form had not finished loading. Please reload the page and try again.', email };

  const parsed = schema.safeParse({ email, source: form.get('source') });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check your email address', email };
  const result = await subscribe(parsed.data.email, parsed.data.source);
  return result.ok ? { ok: true } : { ok: false, error: result.error, email };
}

/** The button on the confirm page; the page then says they are on the list. */
export async function confirmAction(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '');
  await confirmSubscription(token);
  redirect(`/subscribe/confirm/${encodeURIComponent(token)}`);
}

/** The button on the leave page; the page then says it is done. */
export async function leaveAction(form: FormData): Promise<void> {
  const token = String(form.get('token') ?? '');
  await unsubscribe(token);
  redirect(`/subscribe/leave/${encodeURIComponent(token)}`);
}
