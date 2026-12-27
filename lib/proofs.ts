import { randomBytes } from 'node:crypto';
import { and, eq, gte, lte, ne, or, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import { events, places, proofs, type Event, type Image, type Place, type Proof, type ProofDetails } from '@/lib/db/schema';
import { hashToken } from '@/lib/auth/accounts';
import { getUser } from '@/lib/auth/session';
import { canEditListing } from '@/lib/auth/roles';
import { env } from '@/lib/env';
import { guideEvent, guideVenue, type GuideEvent, type GuideVenue } from '@/lib/domain/guide-entry';
import { editions } from '@/lib/guide';
import { BOOKED, PROOF_SIZES, bookedIn, byAddress, ownWordsOf, venueGroup, type RecipientGroup, cleanHours, cleanMonths, deadlineText, linkWorks, type DetailsForm } from '@/lib/domain/proof';
import { emailEnabled, sendEmail } from '@/lib/email/send';
import { proofEmail } from '@/lib/email/templates';

export { BOOKED, linkWorks };

/** The editions a proof can be for: this year's and next, by name ("Winter 2026"), with their dates. */
export function proofEditions(today = new Date()) {
  const y = today.getUTCFullYear();
  return [...editions(y), ...editions(y + 1)];
}

export const editionWindow = (name: string) => proofEditions().find((e) => e.name === name)?.window ?? null;

/** A fresh link's secret: only its hash is kept. */
export function newToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString('base64url');
  return { token, hash: hashToken(token) };
}

/** The email's button: it signs the client in to their listing, or opens the proof on its own page where it cannot. */
export const proofLink = (token: string) => `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/proof/${token}/enter`;

/** Someone who can be sent a proof: a venue in the guide, or a highlighted event on in the edition. */
export type Recipient = { group: RecipientGroup; kind: 'venue' | 'event'; listingId: string; name: string; email: string | null; size: string; proof: Proof | null };

/**
 * Everyone who can be sent a proof for an edition, with the proof already
 * made for them, if any: every venue in the guide, those with space booked
 * in it first (biggest first), then other clients, then free listings;
 * then highlighted events on in its dates.
 */
export async function proofRecipients(edition: string): Promise<Recipient[]> {
  const window = editionWindow(edition);
  const [venueRows, eventRows, made] = await Promise.all([
    db.select().from(places).where(and(eq(places.inclusion, 'included'), eq(places.review, 'approved'))),
    window
      ? db.select().from(events).where(and(eq(events.highlight, true), ne(events.inclusion, 'excluded'), eq(events.review, 'approved'), lte(events.startsOn, window.to), gte(events.endsOn, window.from)))
      : Promise.resolve([] as Event[]),
    db.select().from(proofs).where(eq(proofs.edition, edition)),
  ]);
  const proofOf = (kind: string, id: string) => made.find((p) => p.kind === kind && p.listingId === id) ?? null;
  // Nothing booked in this edition: the free listing box, whatever size an earlier one had.
  const sizeOf = (p: Place) => (bookedIn(p.spaceByEdition, edition) ? p.spaceByEdition[edition]! : 'free');
  const order = ['booked', 'client', 'free'];
  const rank = (r: Recipient) => (r.group === 'booked' ? PROOF_SIZES.indexOf(r.size as never) : 0);
  return [
    ...venueRows
      .map((p): Recipient => ({ group: venueGroup(p, edition), kind: 'venue', listingId: p.id, name: p.name, email: p.email, size: sizeOf(p), proof: proofOf('venue', p.id) }))
      .sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group) || rank(a) - rank(b) || a.name.localeCompare(b.name)),
    ...eventRows.map((e): Recipient => ({ group: 'highlight', kind: 'event', listingId: e.id, name: e.title, email: e.email, size: 'highlight', proof: proofOf('event', e.id) })).sort((a, b) => a.name.localeCompare(b.name)),
  ];
}

export async function proofByToken(token: string): Promise<Proof | null> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return null;
  const h = hashToken(token);
  // This link, or one sent before a reminder replaced it.
  const [row] = await db.select().from(proofs).where(or(eq(proofs.tokenHash, h), sql`${h} = any(${proofs.formerTokenHashes})`));
  return row ?? null;
}

/** How a proof is reached: by its emailed link, or by the client signed in to their listings. */
export type ProofKey = { token?: string; proofId?: string };

/** The proof the key opens: the link's own, or one for a listing the signed-in person may edit. */
export async function proofFor(key: ProofKey): Promise<Proof | null> {
  if (key.token) return proofByToken(key.token);
  if (!key.proofId || !/^[0-9a-f-]{36}$/.test(key.proofId)) return null;
  const user = await getUser();
  if (!user) return null;
  const [p] = await db.select().from(proofs).where(eq(proofs.id, key.proofId));
  if (!p) return null;
  const table = p.kind === 'venue' ? places : events;
  const [listing] = await db.select({ businessId: table.businessId }).from(table).where(eq(table.id, p.listingId));
  return listing && canEditListing(user, listing) ? p : null;
}

/** The proofs still open for a listing, newest edition first: what its owner sees beside their online details. */
export async function openProofsFor(kind: 'venue' | 'event', listingId: string): Promise<Proof[]> {
  const rows = await db.select().from(proofs).where(and(eq(proofs.kind, kind), eq(proofs.listingId, listingId)));
  return rows.filter((p) => linkWorks(p.deadline)).sort((a, b) => b.deadline.localeCompare(a.deadline));
}

/** The entry as the edition prints it: a venue at the size booked, or an event's highlight page. */
/** A venue's details as its proof form starts: the listing as it stands. */
export function detailsOf(p: Place): DetailsForm {
  return { phone: p.phone, email: p.email, website: p.website, addressLine1: p.addressLine1, parish: p.parish, postcode: p.postcode, openingHours: cleanHours(p.openingHours), openMonths: cleanMonths(p.openMonths), summary: p.summary, description: p.description, ownWords: ownWordsOf(p) };
}

export type ProofEntry =
  | { kind: 'venue'; /** Whether it has space booked in the edition, or the free listing box. */ booked: boolean; venue: GuideVenue; listing: Place; copy: string; image: Image | null }
  | { kind: 'event'; event: GuideEvent; listing: Event; copy: string; image: Image | null };

export async function proofEntry(proof: Pick<Proof, 'kind' | 'listingId' | 'edition'>): Promise<ProofEntry | null> {
  if (proof.kind === 'venue') {
    const [p] = await db.select().from(places).where(eq(places.id, proof.listingId));
    if (!p) return null;
    const booked = bookedIn(p.spaceByEdition, proof.edition);
    // Its standing size may be an earlier edition's: a proof never shows space nobody has booked.
    const venue = guideVenue({ ...p, listingSize: booked ? p.spaceByEdition[proof.edition]! : 'listing' });
    return { kind: 'venue', booked, venue, listing: p, copy: venue.copy, image: p.headerImage };
  }
  const [row] = await db.select({ event: events, venue: places }).from(events).leftJoin(places, eq(places.id, events.placeId)).where(eq(events.id, proof.listingId));
  if (!row) return null;
  const event = guideEvent(row.event, row.venue, editionWindow(proof.edition) ?? undefined);
  if (!event) return null;
  return { kind: 'event', event, listing: row.event, copy: event.extendedCopy, image: row.event.headerImage };
}

/** A proof as it is before anyone answers it. */
const FRESH = {
  status: 'sent' as const,
  openedAt: null,
  repliedAt: null,
  remindedAt: null,
  proposedCopy: null,
  proposedImage: null,
  proposedDetails: null,
  note: null,
  artwork: null,
  artworkFiles: [],
  artworkDue: null,
  reviewedBy: null,
  reviewedAt: null,
  reviewNote: null,
};

/** What sending came to: how many went, and, when the site cannot send email, each link to pass on by hand. */
export type SendResult = { sent: number; failed: string[]; links: { name: string; email: string; link: string }[] };

type Delivery = { name: string; token: string };

/** Resend turns away more than a couple of requests a second, and a whole guide's worth go out at once. */
const SEND_GAP_MS = 550;
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** One email to an address, with the link to each of its entries. */
async function deliver(to: { email: string; edition: string; deadline: string; entries: Delivery[]; reminder?: boolean }, out: SendResult) {
  const entries = to.entries.map((e) => ({ name: e.name, link: proofLink(e.token) }));
  if (!emailEnabled()) {
    out.links.push(...entries.map((e) => ({ ...e, email: to.email })));
    return;
  }
  if (out.sent || out.failed.length) await pause(SEND_GAP_MS);
  const ok = await sendEmail({ to: to.email, ...proofEmail({ entries, edition: to.edition, deadline: deadlineText(to.deadline), reminder: to.reminder }) });
  if (ok) out.sent += 1;
  else out.failed.push(...entries.map((e) => e.name));
}

/**
 * Proofs for the recipients chosen, to the addresses given: a new proof
 * and link for each who has none; a fresh link to the same proof for one
 * sent again (the earlier link keeps working). An address with several
 * entries gets one email with them all. The deadline is the edition's,
 * set as they go out.
 */
export async function issueProofs(edition: string, deadline: string, picks: { kind: 'venue' | 'event'; listingId: string; email: string }[], by: string): Promise<SendResult> {
  const out: SendResult = { sent: 0, failed: [], links: [] };
  const everyone = await proofRecipients(edition);
  for (const { email, entries } of byAddress(picks)) {
    const made: Delivery[] = [];
    for (const pick of entries) {
      const r = everyone.find((x) => x.kind === pick.kind && x.listingId === pick.listingId);
      if (!r) continue;
      const { token, hash } = newToken();
      const now = new Date();
      if (r.proof) {
        await db
          .update(proofs)
          // Sent again: a fresh start, so nobody sees an answer or a verdict that was not theirs.
          .set({ email, deadline, tokenHash: hash, formerTokenHashes: [...r.proof.formerTokenHashes, r.proof.tokenHash], sentBy: by, sentAt: now, updatedAt: now, ...FRESH })
          .where(eq(proofs.id, r.proof.id));
      } else {
        await db.insert(proofs).values({ edition, kind: r.kind, listingId: r.listingId, email, tokenHash: hash, deadline, sentBy: by });
      }
      made.push({ name: r.name, token });
    }
    if (made.length) await deliver({ email, edition, deadline, entries: made }, out);
  }
  return out;
}

/** A reminder to each who has not answered: a fresh link, the first still working. */
export async function remindProofs(edition: string): Promise<SendResult> {
  const out: SendResult = { sent: 0, failed: [], links: [] };
  const waiting = (await proofRecipients(edition)).flatMap((r) => (r.proof && (r.proof.status === 'sent' || r.proof.status === 'opened') && linkWorks(r.proof.deadline) ? [{ name: r.name, proof: r.proof, email: r.proof.email }] : []));
  for (const { email, entries } of byAddress(waiting)) {
    const made: Delivery[] = [];
    for (const { name, proof: p } of entries) {
      const { token, hash } = newToken();
      const now = new Date();
      await db.update(proofs).set({ tokenHash: hash, formerTokenHashes: [...p.formerTokenHashes, p.tokenHash], remindedAt: now, updatedAt: now }).where(eq(proofs.id, p.id));
      made.push({ name, token });
    }
    // Entries sent at different times may differ: the soonest is the one to say.
    const deadline = entries.map((e) => e.proof.deadline).sort()[0]!;
    await deliver({ email, edition, deadline, entries: made, reminder: true }, out);
  }
  return out;
}

/**
 * Staff take a client's changes: their words (as staff may have trimmed
 * them) as the listing's guide copy, and their picture as its picture,
 * each locked so no import replaces them. Print and website both.
 */
export async function acceptProof(id: string, copy: string | null, usePicture: boolean, by: string, details: ProofDetails | null = null) {
  const [p] = await db.select().from(proofs).where(eq(proofs.id, id));
  if (!p) return;
  const table = p.kind === 'venue' ? places : events;
  const [row] = await db.select({ locked: table.lockedFields }).from(table).where(eq(table.id, p.listingId));
  if (!row) return;
  const now = new Date();
  const set: Record<string, unknown> = {};
  const locked = new Set(row.locked);
  if (copy) {
    set.guideCopy = copy;
    locked.add('guideCopy');
  }
  if (usePicture && p.proposedImage) {
    set.headerImage = p.proposedImage;
    locked.add('headerImage');
  }
  // Their details, as staff leave them ticked: on the listing, for print and online alike.
  if (p.kind === 'venue') {
    for (const [k, v] of Object.entries(details ?? {})) {
      set[k] = v;
      locked.add(k);
    }
    // New words: ours were written from theirs when they sent them (website, card, guide). The listing box's one line is written again from them, unless a person wrote it.
    if (typeof set.description === 'string' && !row.locked.includes('guideLine')) set.guideLine = null;
  }
  if (Object.keys(set).length) {
    await db.update(table).set({ ...set, lockedFields: [...locked], editedBy: by, editedAt: now, updatedAt: now }).where(eq(table.id, p.listingId));
  }
  await db.update(proofs).set({ status: 'accepted', reviewedBy: by, reviewedAt: now, updatedAt: now }).where(eq(proofs.id, id));
}

export async function declineProof(id: string, note: string | null, by: string) {
  const now = new Date();
  await db.update(proofs).set({ status: 'declined', reviewNote: note, reviewedBy: by, reviewedAt: now, updatedAt: now }).where(eq(proofs.id, id));
}


/** A proof by its id, for staff. */
export const proofsWith = (id: string) => db.select().from(proofs).where(eq(proofs.id, id));

/** The editions still to come, soonest first: what a venue can ask for space in. One under way is printed already. */
export function upcomingEditions(today = new Date()): string[] {
  const iso = today.toISOString().slice(0, 10);
  return proofEditions(today).filter((e) => e.window.from > iso).slice(0, 4).map((e) => e.name);
}
