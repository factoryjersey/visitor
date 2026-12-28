'use server';

import { z } from 'zod';
import { bookedLately, bookerFor, raiseProposal } from '@/lib/bookings';
import { staffAddresses } from '@/lib/claims';
import { db } from '@/lib/db';
import { spaceBookings } from '@/lib/db/schema';
import { BOOKINGS_EMAIL, EDITION, PLANS, PLAN_KEYS, SPACE_KEYS, editionsFrom, isAnnual, seasonPrice, total, upgradeSeasonPrice, type Plan, type SpaceKey } from '@/lib/domain/ratecard';
import { sendEmail } from '@/lib/email/send';
import { bookingReceivedEmail, bookingStaffEmail } from '@/lib/email/templates';
import { env } from '@/lib/env';
import { upcomingEditions } from '@/lib/proofs';

const text = (max: number) => z.string().trim().max(max);
const bookingSchema = z
  .object({
    space: z.enum(SPACE_KEYS as [SpaceKey, ...SpaceKey[]]),
    plan: z.enum(PLAN_KEYS as [Plan, ...Plan[]]),
    upgradeSeasons: z.coerce.number().int().min(0).max(4),
    first: z.string().regex(EDITION),
    business: text(200).min(1, 'Tell us the business name.'),
    name: text(200).min(1, 'Tell us your name.'),
    email: text(320).toLowerCase().email('Check the email address.'),
    phone: text(60).transform((s) => s || null),
    note: text(1000).transform((s) => s || null),
  })
  .refine((b) => b.upgradeSeasons === 0 || isAnnual(b.plan), 'The editorial upgrade comes with an annual booking.');

/**
 * Somebody asks to book space from the rate card. Nothing is confirmed or
 * charged: it raises a proposal in FactoryOS, which staff check and send
 * to be signed. Prices are ours, never the form's.
 */
export async function bookSpace(form: FormData): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = bookingSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? 'Check what you have chosen.' };
  const b = parsed.data;
  if (!upcomingEditions().includes(b.first)) return { ok: false, error: 'That edition has closed. Choose another.' };
  const booker = await bookerFor(form);
  if (!booker) return { ok: false, error: 'This page has closed. Open it again from your email, or sign in again.' };
  if ((await bookedLately(booker.id)) >= 5) return { ok: false, error: `We already have several bookings from you today. We will be in touch, or email ${BOOKINGS_EMAIL}.` };

  const [row] = await db
    .insert(spaceBookings)
    .values({
      listingKind: booker.kind,
      listingId: booker.id,
      listingName: booker.name,
      listingPath: booker.path,
      linkHash: booker.linkHash,
      business: b.business,
      contactName: b.name,
      email: b.email,
      phone: b.phone,
      space: b.space,
      plan: b.plan,
      editions: editionsFrom(b.first, PLANS[b.plan].seasons),
      upgradeSeasons: b.upgradeSeasons,
      seasonPence: seasonPrice(b.space, b.plan),
      upgradeSeasonPence: upgradeSeasonPrice(b.upgradeSeasons, b.plan),
      totalPence: total(b.space, b.plan, b.upgradeSeasons),
      note: b.note,
    })
    .returning();
  const raised = await raiseProposal(row!);

  const to = await staffAddresses();
  if (to.length) await sendEmail({ to, replyTo: b.email, ...bookingStaffEmail(raised, `${env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '')}/admin/bookings`) });
  await sendEmail({ to: b.email, replyTo: BOOKINGS_EMAIL, ...bookingReceivedEmail(raised) });
  return { ok: true };
}
