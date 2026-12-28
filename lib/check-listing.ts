import { and, eq, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { experiences, places, providers, users, type User } from '@/lib/db/schema';
import { isEmailListed } from '@/lib/auth/permissions';
import { isStaff } from '@/lib/auth/roles';
import { getSupabaseAdmin } from '@/lib/auth/supabase-admin';
import { proofAccount } from '@/lib/proof-access';
import { emailEnabled, sendEmail } from '@/lib/email/send';
import { checkListingEmail, site } from '@/lib/email/templates';
import { env } from '@/lib/env';

/**
 * "Check your listing": one public page where a business in the guide types
 * its email and gets a link that signs it in. Only an address we already
 * hold for a listing in the guide, or a client's own account, is sent one;
 * the page says the same either way, so it never tells who is listed.
 */

export type OwnListing = { kind: 'venue' | 'experience'; listingId: string; name: string; provider: { id: string; name: string } | null };

/** The venues and tours in the guide that give this address, a tour's own or its provider's. */
export async function listingsAt(address: string): Promise<OwnListing[]> {
  const email = address.trim().toLowerCase();
  const [venues, tours] = await Promise.all([
    db.select({ id: places.id, name: places.name }).from(places).where(and(eq(places.inclusion, 'included'), eq(places.review, 'approved'), sql`lower(trim(${places.email})) = ${email}`)),
    db
      .select({ id: experiences.id, name: experiences.title, provider: { id: providers.id, name: providers.name } })
      .from(experiences)
      .leftJoin(providers, eq(providers.id, experiences.providerId))
      .where(and(eq(experiences.inclusion, 'included'), eq(experiences.review, 'approved'), or(sql`lower(trim(${experiences.email})) = ${email}`, sql`lower(trim(${providers.email})) = ${email}`))),
  ]);
  return [
    ...venues.map((v): OwnListing => ({ kind: 'venue', listingId: v.id, name: v.name, provider: null })),
    ...tours.map((t): OwnListing => ({ kind: 'experience', listingId: t.id, name: t.name, provider: t.provider })),
  ];
}

/** Asked again within this, the first link will do: a new one would stop it working. */
const AGAIN_AFTER_MS = 10 * 60_000;
/** Links in an hour, all addresses, past which we stop: a bot feeding the form. */
const LINKS_PER_HOUR = 200;
/** When each address was last sent a link. In memory: one web instance, and a restart only forgets a limit. */
const sentTo = new Map<string, number>();

export const checkListingReady = () => emailEnabled() && Boolean(env.SUPABASE_SERVICE_ROLE_KEY);

/** Sends the link, if the address is one we hold. Says nothing of whether it did, except in the log when something broke. */
export async function sendCheckLink(address: string): Promise<void> {
  const email = address.trim().toLowerCase();
  const now = Date.now();
  for (const [e, at] of sentTo) if (now - at > 3_600_000) sentTo.delete(e);
  if (now - (sentTo.get(email) ?? 0) < AGAIN_AFTER_MS) return;

  // Never a staff account: a link in an email must not open the admin.
  if (isEmailListed(email, env.SUPERADMIN_EMAILS)) return;
  const [account] = await db.select().from(users).where(eq(users.email, email));
  if (account && (account.disabledAt || isStaff(account.role))) return;
  const listings = await listingsAt(email);
  if (!listings.length && !account?.businessId) return;

  if (sentTo.size >= LINKS_PER_HOUR) {
    console.warn(`check-listing: ${sentTo.size} links in the last hour, not sending more`);
    return;
  }
  const admin = getSupabaseAdmin();
  if (!admin) return;
  sentTo.set(email, now);
  try {
    const made = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (made.error && !/already|registered|exists/i.test(made.error.message)) throw made.error;
    const link = await admin.auth.admin.generateLink({ type: 'magiclink', email });
    if (link.error) throw link.error;
    const ok = await sendEmail({ to: email, ...checkListingEmail({ names: listings.map((l) => l.name), link: `${site()}/check-your-listing/open/${link.data.properties.hashed_token}` }) });
    if (!ok) sentTo.delete(email);
  } catch (e) {
    sentTo.delete(email);
    console.error('check-listing link', (e as Error).message);
  }
}

/**
 * Gives the person at an address, once their link has proved it is theirs,
 * the listings that carry it, as a proof's link does. Where they then go:
 * their listing, or the list of them. Null if none could be theirs.
 */
export async function takeUpListings(address: string): Promise<{ user: User; path: string } | null> {
  const email = address.trim().toLowerCase();
  const found = [];
  // One at a time: the first makes the business the rest join.
  for (const l of await listingsAt(email)) {
    const a = await proofAccount({ ...l, email, invitedBy: 'check your listing' });
    if (a) found.push(a);
  }
  if (found.length) return { user: found[0]!.user, path: found.length === 1 ? found[0]!.path : '/account' };
  const [account] = await db.select().from(users).where(eq(users.email, email));
  return account && !account.disabledAt && !isStaff(account.role) && account.businessId ? { user: account, path: '/account' } : null;
}
