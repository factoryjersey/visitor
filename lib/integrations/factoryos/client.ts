import { createHmac } from 'node:crypto';
import { z } from 'zod';
import { env } from '@/lib/env';

/** What FactoryOS is sent: its guideBookingSchema (lib/domain/guide-booking.ts there) is the other half. */
export type BookingMessage = {
  id: string;
  business: string;
  listing: { name: string; url: string } | null;
  linkHash: string | null;
  contact: { name: string; email: string; phone: string | null };
  space: string;
  plan: string;
  upgradeSeasons: number;
  editions: string[];
  quoted: { space: number; upgrade: number };
  note: string | null;
};

const replySchema = z.object({ ok: z.literal(true), contract: z.string().nullable(), problem: z.string().optional(), url: z.string().url() });
export type BookingReply = z.infer<typeof replySchema>;

/** Signed as Standard Webhooks are: an id, a time and an HMAC of both with the body. */
export function signed(body: string, id: string, secret: string, now = new Date()): Record<string, string> {
  const timestamp = String(Math.floor(now.getTime() / 1000));
  const signature = createHmac('sha256', Buffer.from(secret, 'base64')).update(`${id}.${timestamp}.${body}`).digest('base64');
  return { 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${signature}` };
}

/** Raises a proposal in FactoryOS. Throws when it could not be reached or refused; safe to send again. */
export async function sendBooking(message: BookingMessage): Promise<BookingReply> {
  if (!env.FACTORYOS_BOOKING_SECRET) throw new Error('FactoryOS is not connected: FACTORYOS_BOOKING_SECRET is not set.');
  const body = JSON.stringify(message);
  const res = await fetch(`${env.FACTORYOS_URL.replace(/\/$/, '')}/api/guide-je/booking`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...signed(body, message.id, env.FACTORYOS_BOOKING_SECRET) },
    body,
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`FactoryOS answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return replySchema.parse(await res.json());
}
