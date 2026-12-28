/**
 * What an advert in the printed guide costs, before GST: the rate card the
 * owner sent on 28 December 2026. Prices are for one season, in pence, by
 * how many are booked; the card prints the total, which is this times the
 * seasons. FactoryOS holds the same rates as its `vg-*` products and says
 * on the contract where the two differ, so change both together.
 *
 * Two likely misprints on the card are put right: the banner's two seasons
 * are £945 (it prints £840) and the upgrade's direct debit £110 a month (it
 * prints £123). The quarter page is not on the card; its price was given
 * separately.
 */
export const PLANS = {
  one: { seasons: 1, label: '1 season' },
  two: { seasons: 2, label: '2 seasons' },
  three: { seasons: 3, label: '3 seasons' },
  annual: { seasons: 4, label: 'Annual' },
  prepaid: { seasons: 4, label: 'Annual, prepaid' },
  dd: { seasons: 4, label: 'Annual, paid monthly' },
} as const;
export type Plan = keyof typeof PLANS;
export const PLAN_KEYS = Object.keys(PLANS) as Plan[];
export const isAnnual = (plan: Plan) => PLANS[plan].seasons === 4;

/** A season's price when 1, 2, 3 or 4 are booked, and 4 paid up front (which direct debit pays too). */
type Rates = readonly [number, number, number, number, number];
const RATE: Record<Plan, number> = { one: 0, two: 1, three: 2, annual: 3, prepaid: 4, dd: 4 };

export const SPACES = {
  square: { label: 'Square', size: '49.5 × 49.5mm', rates: [26_500, 23_850, 21_200, 18_550, 16_700] },
  banner: { label: 'Banner', size: '103 × 49.5mm', rates: [52_500, 47_250, 42_000, 36_750, 33_075] },
  quarter: { label: 'Quarter page', size: '45 × 73mm', rates: [39_500, 35_550, 31_600, 27_650, 24_875] },
  triple: { label: 'Triple', size: '49.5 × 157mm', rates: [82_500, 74_250, 66_000, 57_750, 51_975] },
  half: { label: 'Half page', size: '103 × 77mm', rates: [82_500, 74_250, 66_000, 57_750, 51_975] },
  quad: { label: 'Quad', size: '103 × 103mm', rates: [94_500, 85_050, 75_600, 66_150, 59_525] },
  full: { label: 'Full page', size: '103 × 157mm', rates: [162_500, 146_250, 130_000, 113_750, 102_375] },
  dps: { label: 'Double page', size: '230 × 165mm', rates: [239_500, 215_550, 191_600, 167_650, 150_875] },
  'inside-front': { label: 'Inside front, double page', size: '230 × 165mm', rates: [269_500, 242_550, 215_600, 188_650, 169_775] },
  'inside-back': { label: 'Inside back cover and bonus page', size: '230 × 165mm', rates: [269_500, 242_550, 215_600, 188_650, 169_775] },
  'back-cover': { label: 'Back cover', size: '115 × 165mm', rates: [279_500, 251_550, 223_600, 195_650, 176_075] },
} as const satisfies Record<string, { label: string; size: string; rates: Rates }>;
export type SpaceKey = keyof typeof SPACES;
export const SPACE_KEYS = Object.keys(SPACES) as SpaceKey[];

/** A half-page entry of 100 words about the business, beside an annual advert. */
export const UPGRADE = { label: 'Editorial upgrade to a half page', rates: [52_500, 47_250, 42_000, 36_750, 33_075] as Rates };

export const seasonPrice = (space: SpaceKey, plan: Plan) => SPACES[space].rates[RATE[plan]]!;
/** The upgrade's price for one season, when it runs for this many beside an annual advert. */
export const upgradeSeasonPrice = (seasons: number, plan: Plan) => (seasons === 4 ? UPGRADE.rates[RATE[plan]]! : seasons > 0 ? UPGRADE.rates[seasons - 1]! : 0);

export const total = (space: SpaceKey, plan: Plan, upgradeSeasons = 0) =>
  seasonPrice(space, plan) * PLANS[plan].seasons + upgradeSeasonPrice(upgradeSeasons, plan) * upgradeSeasons;
/** A twelfth, to the pound, as the card prints it. */
export const monthly = (pence: number) => Math.round(pence / 1200) * 100;
export const gst = (pence: number) => Math.round(pence * 0.05);

/** Printed on the rate card for bookings. */
export const BOOKINGS_EMAIL = 'bookings@factory.je';

const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const EDITION = /^(Spring|Summer|Autumn|Winter) (\d{4})$/;
/** This many editions in a row, from this one: "Autumn 2027", "Winter 2027", "Spring 2028". */
export function editionsFrom(first: string, count: number): string[] {
  const m = first.match(EDITION);
  if (!m) return [];
  const start = Number(m[2]) * 4 + SEASONS.indexOf(m[1]!);
  return Array.from({ length: count }, (_, i) => `${SEASONS[(start + i) % 4]} ${Math.floor((start + i) / 4)}`);
}
