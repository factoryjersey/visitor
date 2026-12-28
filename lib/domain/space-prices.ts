import type { SpaceSize } from '@/lib/db/schema';
import { seasonPrice, type SpaceKey } from '@/lib/domain/ratecard';

/**
 * What an entry of each size costs, in pence and before GST. A price buys
 * an advert, and the entry that comes with it: a double-page advert brings
 * a full-page entry, a full-page one three-quarters, a half a half, a
 * quarter a quarter.
 */
export type SpacePrice = { space: SpaceKey; advert: string; once: number; /** Each season, when four are booked. */ overFour: number };

const price = (space: SpaceKey, advert: string): SpacePrice => ({ space, advert, once: seasonPrice(space, 'one'), overFour: seasonPrice(space, 'annual') });

export const SPACE_PRICES: Partial<Record<SpaceSize | 'sixteenth', SpacePrice>> = {
  quarter: price('quarter', 'a quarter-page advert'),
  half: price('half', 'a half-page advert'),
  'three-quarters': price('full', 'a full-page advert'),
  full: price('dps', 'a double-page advert'),
};

/** "£395", "£276.50": pence only when there are any. */
export const pounds = (pence: number) => `£${(pence / 100).toLocaleString('en-GB', { minimumFractionDigits: pence % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
