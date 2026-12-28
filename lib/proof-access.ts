import { eq } from 'drizzle-orm';
import { db } from '@/lib/db';
import { businesses, users, type ListingKind, type User } from '@/lib/db/schema';
import { isStaff } from '@/lib/auth/roles';
import { isEmailListed } from '@/lib/auth/permissions';
import { env } from '@/lib/env';
import { KIND_PATH } from '@/lib/account-paths';
import { TABLES, titleOf } from '@/lib/listings';

/**
 * The account an emailed link signs in to (a proof's, or one asked for at
 * /check-your-listing): the listing's owner, for the address it went to. Made on first use when there is none: a
 * business named for the listing (or a tour's provider), and a provider account for the address,
 * who then owns the listing (their changes still come to staff to check).
 *
 * Never a staff account: a link in an email must not open the admin. And
 * not when the listing already belongs to another business: that person
 * may answer the proof by its page, but owning the listing is for staff
 * to decide. Null in either case.
 */
export async function proofAccount(proof: { kind: ListingKind; listingId: string; email: string; provider?: { id: string; name: string } | null; invitedBy?: string }): Promise<{ user: User; path: string } | null> {
  const email = proof.email.trim().toLowerCase();
  // An address that becomes a superadmin on first sign-in is never made a client.
  if (isEmailListed(email, env.SUPERADMIN_EMAILS)) return null;
  const table = TABLES[proof.kind];
  const [row] = await db.select().from(table).where(eq(table.id, proof.listingId));
  if (!row) return null;
  const listing = { id: row.id, slug: row.slug, businessId: row.businessId, name: proof.provider?.name ?? titleOf(row as { name?: string; title?: string }) };
  const path = `/account/${KIND_PATH[proof.kind]}/${listing.slug}`;

  const [existing] = await db.select().from(users).where(eq(users.email, email));
  if (existing) {
    if (existing.disabledAt || isStaff(existing.role) || !existing.businessId) return null;
    if (listing.businessId && listing.businessId !== existing.businessId) return null;
    if (!listing.businessId) await db.update(table).set({ businessId: existing.businessId, updatedAt: new Date() }).where(eq(table.id, listing.id));
    return { user: existing, path };
  }

  let businessId = listing.businessId;
  if (!businessId) {
    const [made] = await db.insert(businesses).values({ name: listing.name, email, providerId: proof.provider?.id ?? null }).returning({ id: businesses.id });
    businessId = made!.id;
    await db.update(table).set({ businessId, updatedAt: new Date() }).where(eq(table.id, listing.id));
  }
  const [user] = await db.insert(users).values({ email, role: 'provider', businessId, invitedBy: proof.invitedBy ?? 'proof link' }).onConflictDoNothing().returning();
  if (!user) return null;
  return { user, path };
}
