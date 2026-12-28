import { createHmac } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import type { SpaceBooking } from '@/lib/db/schema';
import { PLANS, PLAN_KEYS, SPACES, SPACE_KEYS, editionsFrom, monthly, total, type SpaceKey } from '@/lib/domain/ratecard';
import { bookingReceivedEmail, bookingStaffEmail } from '@/lib/email/templates';
import { signed } from '@/lib/integrations/factoryos/client';

vi.mock('@/lib/env', () => ({ env: { NEXT_PUBLIC_APP_URL: 'https://guide.je', FACTORYOS_URL: 'https://os.factory.je' } }));

/** The printed card, in pounds: 1, 2, 3 seasons, annual, prepaid, a month. The quarter page is not on it. */
const CARD: Partial<Record<SpaceKey, number[]>> = {
  square: [265, 477, 636, 742, 668, 56],
  banner: [525, 945, 1260, 1470, 1323, 110],
  triple: [825, 1485, 1980, 2310, 2079, 173],
  half: [825, 1485, 1980, 2310, 2079, 173],
  quad: [945, 1701, 2268, 2646, 2381, 198],
  full: [1625, 2925, 3900, 4550, 4095, 341],
  dps: [2395, 4311, 5748, 6706, 6035, 503],
  'inside-front': [2695, 4851, 6468, 7546, 6791, 566],
  'inside-back': [2695, 4851, 6468, 7546, 6791, 566],
  'back-cover': [2795, 5031, 6708, 7826, 7043, 587],
};

describe('the rate card', () => {
  it('has the printed totals', () => {
    for (const s of SPACE_KEYS.filter((k) => k !== 'quarter'))
      expect(PLAN_KEYS.map((p) => (p === 'dd' ? monthly(total(s, p)) : total(s, p)) / 100), SPACES[s].label).toEqual(CARD[s]);
  });

  it('adds the editorial upgrade for as many seasons as it runs', () => {
    expect(([1, 2, 3, 4] as const).map((n) => (total('half', 'annual', n) - total('half', 'annual')) / 100)).toEqual([525, 945, 1260, 1470]);
    expect((total('half', 'prepaid', 4) - total('half', 'prepaid')) / 100).toBe(1323);
  });

  it('runs editions on into the next year', () => {
    expect(editionsFrom('Autumn 2027', PLANS.annual.seasons)).toEqual(['Autumn 2027', 'Winter 2027', 'Spring 2028', 'Summer 2028']);
    expect(editionsFrom('Whenever', 2)).toEqual([]);
  });
});

describe('a booking', () => {
  const b = {
    business: 'The Mill', contactName: 'Sam', email: 'sam@example.com', phone: null, note: null, space: 'half', plan: 'annual', upgradeSeasons: 1,
    editions: ['Spring 2027', 'Summer 2027', 'Autumn 2027', 'Winter 2027'], totalPence: total('half', 'annual', 1), contract: 'B-2026-00300', factoryosUrl: 'https://os.factory.je/contracts/x', problem: null,
  } as unknown as SpaceBooking;

  it('tells staff which contract to check, or why there is none', () => {
    expect(bookingStaffEmail(b, 'https://guide.je/admin/bookings').text).toContain('Open in FactoryOS: https://os.factory.je/contracts/x');
    const failed = bookingStaffEmail({ ...b, contract: null, factoryosUrl: null, problem: 'FactoryOS answered 503' }, 'https://guide.je/admin/bookings').text;
    expect(failed).toContain('There is no contract yet. FactoryOS answered 503');
    expect(failed).toContain('Open the bookings: https://guide.je/admin/bookings');
  });

  it('tells the client nothing is booked yet', () => {
    const { text } = bookingReceivedEmail(b);
    expect(text).toContain('£2,835 before GST, £2,976.75 with it');
    expect(text).toContain('Nothing is booked or charged until you do');
  });

  it('is signed over its id, time and body', () => {
    const secret = Buffer.from('a secret of thirty-two bytes....').toString('base64');
    const h = signed('{"a":1}', 'id-1', secret, new Date(1_800_000_000_000));
    expect(h['webhook-signature']).toBe(`v1,${createHmac('sha256', Buffer.from(secret, 'base64')).update('id-1.1800000000.{"a":1}').digest('base64')}`);
  });
});
