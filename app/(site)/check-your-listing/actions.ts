'use server';

import { after } from 'next/server';
import { z } from 'zod';
import { checkListingReady, sendCheckLink } from '@/lib/check-listing';

export type CheckState = { ok: true; email: string } | { ok: false; error: string; email: string } | null;

const schema = z.string().trim().toLowerCase().email().max(200);
/** Seconds a person takes at least; a form sent faster was not filled in by one. */
const MIN_SECONDS = 2;

/** Asks for a sign-in link. The answer, and how long it takes, are the same whether or not we hold the address. */
export async function askForLink(_prev: CheckState, form: FormData): Promise<CheckState> {
  const typed = String(form.get('email') ?? '');
  const email = schema.safeParse(typed);
  if (!email.success) return { ok: false, error: 'That does not look like an email address.', email: typed };
  const started = Number(form.get('started'));
  if (form.get('website_url') || !started || Date.now() - started < MIN_SECONDS * 1000) return { ok: true, email: email.data };
  if (!checkListingReady()) return { ok: false, error: 'We cannot send links just now. Please try again later.', email: typed };
  after(() => sendCheckLink(email.data).catch((e: Error) => console.error('check-listing', e.message)));
  return { ok: true, email: email.data };
}
