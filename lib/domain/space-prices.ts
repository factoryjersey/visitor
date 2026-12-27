import type { SpaceSize } from '@/lib/db/schema';

/**
 * What space in the guide costs in 2027, in pence and before GST, as
 * confirmed by the owner. A price buys an advert, and the entry that comes
 * with it: a double-page advert brings a full-page entry, a full-page one
 * three-quarters, a half a half, a quarter a quarter.
 */
export type SpacePrice = { advert: string; once: number; /** Each season, when four are booked. */ overFour: number };

export const SPACE_PRICES: Partial<Record<SpaceSize | 'sixteenth', SpacePrice>> = {
  quarter: { advert: 'a quarter-page advert', once: 39_500, overFour: 27_650 },
  half: { advert: 'a half-page advert', once: 82_500, overFour: 57_750 },
  'three-quarters': { advert: 'a full-page advert', once: 159_500, overFour: 111_650 },
  full: { advert: 'a double-page advert', once: 239_500, overFour: 167_700 },
};

/** "£395", "£276.50": pence only when there are any. */
export const pounds = (pence: number) => `£${(pence / 100).toLocaleString('en-GB', { minimumFractionDigits: pence % 100 ? 2 : 0, maximumFractionDigits: 2 })}`;
