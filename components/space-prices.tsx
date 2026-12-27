import { SPACE_PRICES, pounds } from '@/lib/domain/space-prices';

const ENTRY: Record<string, string> = { quarter: '¼ page entry', half: '½ page entry', 'three-quarters': '¾ page entry', full: 'Full page entry' };

/** The bigger spaces and their prices, for a tour: it has no entry preview of its own to show at each size, as a venue has. */
export function SpacePrices() {
  return (
    <section className="max-w-3xl border-t border-stone-200 pt-6">
      <h2 className="font-display text-2xl">Get featured more prominently</h2>
      <p className="mt-1 text-sm text-stone-600">We choose the free listings in the printed guide afresh for each edition. Booking space makes sure of your place, with an advert and a bigger entry about you.</p>
      <ul className="mt-4 divide-y divide-stone-100 rounded border border-stone-200 bg-white text-sm">
        {Object.entries(SPACE_PRICES).map(([size, p]) => (
          <li key={size} className="flex flex-wrap items-baseline justify-between gap-2 p-3">
            <span><b>{ENTRY[size]}</b> with {p.advert}</span>
            <span>{pounds(p.once)} for one season, or {pounds(p.overFour)} a season if you book four</span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-stone-500">Prices exclude GST. To book or ask, reply to the email you had from us.</p>
    </section>
  );
}
