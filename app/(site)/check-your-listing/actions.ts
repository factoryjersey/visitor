'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { checkListingReady, sendCheckLink } from '@/lib/check-listing';
import { NOT_LOADED, signupCheck } from '@/lib/domain/signup-check';

export type CheckState = { ok: true; email: string } | { ok: false; error: string; email: string } | null;

const schema = z.string().trim().toLowerCase().email().max(200);

/** Asks for a sign-in link. The answer, and how long it takes, are the same whether or not we hold the address. */
export async function askForLink(_prev: CheckState, form: FormData): Promise<CheckState> {
  const typed = String(form.get('email') ?? '');
  const email = schema.safeParse(typed);
  if (!email.success) return { ok: false, error: 'That does not look like an email address.', email: typed };
  const check = signupCheck({ trap: form.get('website_url'), started: form.get('started'), now: Date.now() });
  if (check === 'bot') return { ok: true, email: email.data };
  if (check === 'no-script') return { ok: false, error: NOT_LOADED, email: typed };
  if (!checkListingReady()) return { ok: false, error: 'We cannot send links just now. Please try again later.', email: typed };
  after(() => sendCheckLink(email.data).catch((e: Error) => console.error('check-listing', e.message)));
  return { ok: true, email: email.data };
}
