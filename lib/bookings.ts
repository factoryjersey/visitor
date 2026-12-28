import { and, count, eq, gt } from 'drizzle-orm';
import { getUser } from '@/lib/auth/session';
import { canEditListing } from '@/lib/auth/roles';
import { db } from '@/lib/db';
import { experiences, places, spaceBookings, type SpaceBooking } from '@/lib/db/schema';
import { sendBooking } from '@/lib/integrations/factoryos/client';
import { env } from '@/lib/env';
import { linkFor } from '@/lib/listing-links';
import { proofFor } from '@/lib/proofs';

export type Booker = { kind: 'venue' | 'experience'; id: string; name: string; path: string; email: string; linkHash: string | null };

async function listing(kind: Booker['kind'], id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] =
    kind === 'venue'
      ? await db.select({ id: places.id, name: places.name, slug: places.slug, businessId: places.businessId }).from(places).where(eq(places.id, id))
      : await db.select({ id: experiences.id, name: experiences.title, slug: experiences.slug, businessId: experiences.businessId }).from(experiences).where(eq(experiences.id, id));
  return row ?? null;
}
const pathOf = (kind: Booker['kind'], slug: string) => `/${kind === 'venue' ? 'venues' : 'tours'}/${slug}`;

/**
 * Who is asking, and for which listing: the holder of the venue's proof
 * link or of the listing's own, or its owner, signed in. Null for anybody
 * else.
 */
export async function bookerFor(form: FormData): Promise<Booker | null> {
  const text = (k: string) => String(form.get(k) ?? '');
  const found = (kind: Booker['kind'], row: Awaited<ReturnType<typeof listing>>, email: string, linkHash: string | null = null): Booker | null =>
    row && { kind, id: row.id, name: row.name, path: pathOf(kind, row.slug), email, linkHash };

  if (text('token') || text('proofId')) {
    const proof = await proofFor({ token: text('token') || undefined, proofId: text('proofId') || undefined });
    return proof?.kind === 'venue' ? found('venue', await listing('venue', proof.listingId), proof.email) : null;
  }
  if (text('linkToken')) {
    const link = await linkFor(text('linkToken'), text('listingId'));
    return link && found(link.listing.kind, await listing(link.listing.kind, link.listing.id), link.email, link.tokenHash);
  }
  const user = await getUser();
  if (!user) return null;
  const kind = text('listingKind') === 'experience' ? 'experience' : 'venue';
  const row = await listing(kind, text('listingId'));
  return row && canEditListing(user, row) ? found(kind, row, user.email) : null;
}

/** Bookings asked for today for one listing: past a handful it is somebody leaning on the button. */
export async function bookedLately(listingId: string): Promise<number> {
  const [r] = await db.select({ n: count() }).from(spaceBookings).where(and(eq(spaceBookings.listingId, listingId), gt(spaceBookings.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))));
  return r?.n ?? 0;
}

/** Sends a booking to FactoryOS and notes what came of it. The booking is kept here whatever happens, to send again. */
export async function raiseProposal(b: SpaceBooking): Promise<SpaceBooking> {
  let set: Partial<SpaceBooking>;
  try {
    const reply = await sendBooking({
      id: b.id,
      business: b.business,
      listing: { name: b.listingName, url: `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}${b.listingPath}` },
      linkHash: b.linkHash,
      contact: { name: b.contactName, email: b.email, phone: b.phone },
      space: b.space,
      plan: b.plan,
      upgradeSeasons: b.upgradeSeasons,
      editions: b.editions,
      quoted: { space: b.seasonPence, upgrade: b.upgradeSeasonPence },
      note: b.note,
    });
    set = { raisedAt: new Date(), contract: reply.contract, factoryosUrl: reply.url, problem: reply.contract ? null : (reply.problem ?? 'No contract yet.') };
  } catch (e) {
    set = { problem: (e as Error).message.slice(0, 500) };
  }
  const [row] = await db.update(spaceBookings).set(set).where(eq(spaceBookings.id, b.id)).returning();
  return row ?? b;
}
