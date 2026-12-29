import { SPACES, SPACE_KEYS, UPGRADE, monthly, total, type SpaceKey } from '@/lib/domain/ratecard';
import { pounds } from '@/lib/domain/space-prices';

/** The rate card's pictures: an open guide with the space on it, to scale. */
export const spacePicture = (space: SpaceKey | 'upgrade') => `/ratecard/${space}.jpg`;

function Picture({ space }: { space: SpaceKey | 'upgrade' }) {
  // eslint-disable-next-line @next/next/no-img-element -- a small file of ours, already the size it is shown
  return <img src={spacePicture(space)} alt="" loading="lazy" width={920} height={660} className="aspect-[23/16.5] w-full rounded object-cover" />;
}

/**
 * Every option on the rate card, each shown on the page. With `onPick` a
 * picture chooses its space.
 */
export function SpacePictures({ chosen, onPick }: { chosen?: SpaceKey | null; onPick?: (space: SpaceKey) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:gap-x-5 md:grid-cols-3 lg:grid-cols-4">
      {SPACE_KEYS.map((s) => {
        const inside = (
          <>
            <Picture space={s} />
            <span className="mt-2 block text-sm font-semibold text-ink">{SPACES[s].label}</span>
            <span className="block text-xs text-harbour/65">{SPACES[s].size}</span>
            <span className="mt-1 block text-sm text-ink">{pounds(total(s, 'one'))} <span className="text-xs text-harbour/65">a season</span></span>
          </>
        );
        return (
          <li key={s}>
            {onPick ? (
              <button type="button" aria-pressed={chosen === s} onClick={() => onPick(s)} className={`flex h-full w-full flex-col rounded-lg bg-white p-2 text-left ring-1 hover:ring-2 hover:ring-sea ${chosen === s ? 'ring-2 ring-sea' : 'ring-harbour/10'}`}>
                {inside}
              </button>
            ) : (
              <div className="h-full rounded-lg bg-white p-2 ring-1 ring-harbour/10">{inside}</div>
            )}
          </li>
        );
      })}
      <li className="col-span-2 h-full rounded-lg bg-harbour/[0.04] md:col-span-1 p-2 ring-1 ring-harbour/10">
        <Picture space="upgrade" />
        <span className="mt-2 block text-sm font-semibold text-ink">{UPGRADE.label}</span>
        <span className="block text-xs text-harbour/65">100 words, beside any annual advert</span>
        <span className="mt-1 block text-sm text-ink">{pounds(UPGRADE.rates[0])} <span className="text-xs text-harbour/65">a season, or {pounds(monthly(UPGRADE.rates[4] * 4))} a month for a year</span></span>
      </li>
    </ul>
  );
}
