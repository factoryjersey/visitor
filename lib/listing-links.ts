import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '@/lib/db';
import { experiences, listingLinks, places, type Experience, type LinkedListing, type ListingLink, type Place } from '@/lib/db/schema';
import { hashToken } from '@/lib/auth/accounts';

/**
 * A business's own link, from an email we send it: its listings, opened
 * with no sign-in. Whoever holds it can see them, send changes (which wait
 * for staff) and ask about space; nothing it does reaches an account.
 */

/** What a token looks like: 32 random bytes as base64url. */
const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export async function linkByToken(token: string): Promise<ListingLink | null> {
  if (!TOKEN.test(token)) return null;
  const [link] = await db.select().from(listingLinks).where(eq(listingLinks.tokenHash, hashToken(token)));
  return link && link.expiresAt > new Date() ? link : null;
}

/** The link, for one of the listings it opens; null for any other listing. */
export async function linkFor(token: string, listingId: string): Promise<(ListingLink & { listing: LinkedListing }) | null> {
  const link = await linkByToken(token);
  const listing = link?.listings.find((l) => l.id === listingId);
  return link && listing ? { ...link, listing } : null;
}

export type LinkedRow = { kind: 'venue'; row: Place } | { kind: 'experience'; row: Experience };

/** The listings a link opens that are public still, venues first. */
export async function linkedListings(link: ListingLink): Promise<LinkedRow[]> {
  const ids = (kind: LinkedListing['kind']) => link.listings.filter((l) => l.kind === kind).map((l) => l.id);
  const [venues, tours] = await Promise.all([
    ids('venue').length ? db.select().from(places).where(and(inArray(places.id, ids('venue')), eq(places.review, 'approved'))).orderBy(places.name) : [],
    ids('experience').length ? db.select().from(experiences).where(and(inArray(experiences.id, ids('experience')), eq(experiences.review, 'approved'))).orderBy(experiences.title) : [],
  ]);
  return [...venues.map((row): LinkedRow => ({ kind: 'venue', row })), ...tours.map((row): LinkedRow => ({ kind: 'experience', row }))];
}

export const markOpened = (id: string) => db.update(listingLinks).set({ openedAt: new Date() }).where(and(eq(listingLinks.id, id), isNull(listingLinks.openedAt)));
export const markChecked = (id: string) => db.update(listingLinks).set({ checkedAt: new Date() }).where(eq(listingLinks.id, id));
