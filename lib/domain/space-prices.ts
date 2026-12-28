import type { SpaceSize } from '@/lib/db/schema';
import { seasonPrice, total, type SpaceKey } from '@/lib/domain/ratecard';

/**
 * What an entry of each size costs, in pence and before GST. It comes with
 * an advert booked for all four seasons, and not with a shorter booking: a
 * double-page advert brings a full-page entry, a full-page one
 * three-quarters, a half a half, a quarter a quarter.
 */
export type SpacePrice = { space: SpaceKey; entry: string; advert: string; /** Each season, of the four booked. */ season: number; year: number };

const price = (space: SpaceKey, entry: string, advert: string): SpacePrice => ({ space, entry, advert, season: seasonPrice(space, 'annual'), year: total(space, 'annual') });

export const SPACE_PRICES: Partial<Record<SpaceSize | 'sixteenth', SpacePrice>> = {
  quarter: price('quarter', 'quarter-page', 'a quarter-page advert'),
  half: price('half', 'half-page', 'a half-page advert'),
  'three-quarters': price('full', 'three-quarter-page', 'a full-page advert'),
  full: price('dps', 'full-page', 'a double-page advert'),
};

/** The size of entry an annual booking of this space brings, if it brings one. */
export const entryWith = (space: SpaceKey) => Object.values(SPACE_PRICES).find((p) => p.space === space)?.entry ?? null;

/** "£395", "£276.50": pence only when there are any. */
export const pounds = (pence: number) => `£${(pence / 100).toLocaleString('en-GB', { minimumFractionDigits: pence % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
