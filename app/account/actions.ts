'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { createInvite } from '@/lib/auth/accounts';
import { canInvite } from '@/lib/auth/roles';
import { requireProvider } from '@/lib/auth/session';
import { KIND_PATH } from '@/lib/account-paths';
import { LISTING_KINDS } from '@/lib/db/schema';
import { parseListingForm } from '@/lib/domain/listing-form';
import { linkFor, markChecked } from '@/lib/listing-links';
import { createListing, updateListing } from '@/lib/listings';

export type SaveState =
  | { ok: true; at: number; message: string; values?: undefined }
  | { ok: false; at: number; errors: Record<string, string>; message?: string; values: Record<string, string> }
  | null;

const OUTCOME = {
  saved: 'Saved. It is with us for review.',
  submitted: 'Sent for review. The listing stays as it is until we approve the change.',
  unchanged: 'Nothing had changed.',
} as const;

const REWRITTEN = ' We have put your description in the guide’s voice and written the one-line summary shown on listing cards: check both below and change anything we got wrong.';

/** Add or edit one of the business's listings. Which fields count is decided by parseListingForm, never the form. */
export async function saveListingAction(_prev: SaveState, form: FormData): Promise<SaveState> {
  // By a listing's own link: only the listings it opens, and never a new one.
  const link = form.get('linkToken') ? await linkFor(String(form.get('linkToken')), String(form.get('id') ?? '')) : null;
  if (form.get('linkToken') && !link) return { ok: false, at: Date.now(), errors: {}, message: 'This link has closed. Reply to the email it came in and we will help.', values: {} };
  const user = link ? null : await requireProvider();
  const kind = z.enum(LISTING_KINDS).parse(form.get('kind'));
  const id = form.get('id');
  const raw = Object.fromEntries(form);
  const values = Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === 'string')) as Record<string, string>;
  const at = Date.now();

  if (link && link.listing.kind !== kind) return { ok: false, at, errors: {}, message: 'Not found', values };
  const parsed = parseListingForm(kind, raw);
  if (!parsed.ok) return { ok: false, at, errors: parsed.errors, values };

  const result = link
    ? await updateListing(link.listing.kind, link.listing.id, parsed.values as never, { email: link.email, link: true })
    : typeof id === 'string' && id
      ? await updateListing(kind, z.string().uuid().parse(id), parsed.values, user!)
      : await createListing(kind, parsed.values, user!);
  if (!result.ok) return { ok: false, at, errors: {}, message: result.error, values };

  if (link && result.outcome === 'unchanged') {
    await markChecked(link.id);
    return { ok: true, at, message: 'Thank you for checking. Your listing stays as it is.' };
  }
  revalidatePath('/account');
  if (result.outcome === 'created') redirect(`/account/${KIND_PATH[kind]}/${result.slug}?created=1${result.rewritten ? '&rewritten=1' : ''}`);
  return { ok: true, at, message: OUTCOME[result.outcome] + (result.rewritten ? REWRITTEN : '') };
}

type InviteState = { error?: string; link?: string; email?: string; emailed?: boolean } | null;

/** Invite a colleague to the same business. The link is shown once, here, to pass on. */
export async function inviteColleagueAction(_prev: InviteState, form: FormData): Promise<InviteState> {
  const user = await requireProvider();
  const parsed = z.object({ email: z.string().trim().email(), name: z.string().trim().max(120) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: 'Enter an email address.' };
  if (!canInvite(user, { role: 'provider', businessId: user.businessId })) return { error: 'Not allowed.' };
  const result = await createInvite({ ...parsed.data, role: 'provider', businessId: user.businessId, invitedBy: user.email });
  if (!result.ok) return { error: result.error };
  revalidatePath('/account/team');
  return { link: result.link, email: result.email, emailed: result.emailed };
}
