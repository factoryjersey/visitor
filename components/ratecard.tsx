import { PLANS, PLAN_KEYS, SPACES, SPACE_KEYS, UPGRADE, monthly, total, type Plan, type SpaceKey } from '@/lib/domain/ratecard';
import { pounds } from '@/lib/domain/space-prices';

/** What a cell of the card says: the total, or a month's payment. */
export const cardPrice = (space: SpaceKey, plan: Plan) => (plan === 'dd' ? pounds(monthly(total(space, 'dd'))) : pounds(total(space, plan)));

/**
 * The whole rate card: every space, by how many seasons and how they are
 * paid for. With `onChoose` each price is a button that picks it.
 */
export function Ratecard({ chosen, onChoose }: { chosen?: { space: SpaceKey; plan: Plan } | null; onChoose?: (space: SpaceKey, plan: Plan) => void }) {
  const upgrade = [UPGRADE.rates[0], UPGRADE.rates[1] * 2, UPGRADE.rates[2] * 3, UPGRADE.rates[3] * 4, UPGRADE.rates[4] * 4, monthly(UPGRADE.rates[4] * 4)];
  return (
    <>
    <p className="mb-2 text-xs text-harbour/60 md:hidden">Swipe the table for longer bookings and monthly prices.</p>
    <div className="overflow-x-auto rounded-lg bg-white ring-1 ring-harbour/10">
      <table className="w-full min-w-[44rem] text-sm">
        <thead>
          <tr className="border-b border-harbour/10 text-left text-xs text-harbour/65">
            <th scope="col" className="p-3 font-semibold">Space</th>
            {PLAN_KEYS.map((p) => <th key={p} scope="col" className="p-3 text-right font-semibold">{PLANS[p].label}</th>)}
          </tr>
        </thead>
        <tbody className="divide-y divide-harbour/10">
          {SPACE_KEYS.map((s) => (
            <tr key={s}>
              <th scope="row" className="p-3 text-left font-semibold text-ink">
                {SPACES[s].label}
                <span className="block text-xs font-normal text-harbour/55">{SPACES[s].size}</span>
              </th>
              {PLAN_KEYS.map((p) => {
                const on = chosen?.space === s && chosen.plan === p;
                return (
                  <td key={p} className="p-1 text-right tabular-nums">
                    {onChoose ? (
                      <button type="button" aria-pressed={on} aria-label={`${SPACES[s].label}, ${PLANS[p].label}, ${cardPrice(s, p)}${p === 'dd' ? ' a month' : ''}`} onClick={() => onChoose(s, p)} className={`w-full rounded px-2 py-2 text-right ${on ? 'bg-sea font-semibold text-white' : 'text-ink hover:bg-sea/10'}`}>
                        {cardPrice(s, p)}
                      </button>
                    ) : (
                      <span className="block px-2 py-2">{cardPrice(s, p)}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr className="bg-harbour/[0.03]">
            <th scope="row" className="p-3 text-left font-semibold text-ink">
              {UPGRADE.label}
              <span className="block text-xs font-normal text-harbour/55">100 words, full width, beside any annual advert</span>
            </th>
            {upgrade.map((p, i) => <td key={i} className="px-3 py-2 text-right tabular-nums text-ink">{pounds(p)}</td>)}
          </tr>
        </tbody>
      </table>
    </div>
    </>
  );
}
