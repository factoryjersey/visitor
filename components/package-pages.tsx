'use client';

import { useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { GuidePreview } from '@/components/guide/proof-page';
import type { GuideVenue } from '@/lib/domain/guide-entry';
import { SPACES } from '@/lib/domain/ratecard';
import type { SpacePrice } from '@/lib/domain/space-prices';

const PAGE_PX = (115 * 96) / 25.4;

/** Guide pages, set at their printed size, scaled to the width there is. */
export function Sheet({ across = 1, children }: { across?: 1 | 2; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setZoom(el.clientWidth / (PAGE_PX * across));
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [across]);
  return (
    <div ref={ref} className="w-full overflow-hidden bg-white shadow-md ring-1 ring-harbour/15" style={{ aspectRatio: `${115 * across} / 165` }}>
      <div style={{ zoom: zoom ?? 0.5, visibility: zoom ? undefined : 'hidden' }}>{children}</div>
    </div>
  );
}

/** Where the advert goes on its page and its colour on the rate card, in the guide's own millimetres. */
const ADVERT: Partial<Record<SpacePrice['space'], CSSProperties>> = {
  quarter: { right: '7.9mm', bottom: '6mm', width: '45mm', height: '73mm', background: '#8a5bc2' },
  half: { left: '6mm', bottom: '4mm', width: '103mm', height: '77mm', background: '#ecc05a', color: '#1b2a3d' },
  full: { left: '6mm', top: '4mm', width: '103mm', height: '157mm', background: '#b23088' },
  dps: { inset: 0, background: 'linear-gradient(90deg, #475ba9 49.6%, #34468c 50%, #475ba9 50.4%)' },
};

/** Where other places' entries fill the page around theirs: from the left, and the row of the guide's grid of four. */
const OTHERS: Record<'quarter' | 'three-quarters', [left: number, row: number][]> = {
  quarter: [[12, 1], [61.4, 1], [12, 2], [12, 3]],
  'three-quarters': [[7.9, 3], [57.3, 3]],
};

function Others({ size }: { size: keyof typeof OTHERS }) {
  return OTHERS[size].map(([left, row]) => (
    <div key={`${left}-${row}`} aria-hidden="true" className="absolute space-y-[1.8mm] border-t border-stone-300 pt-[2mm]" style={{ left: `${left}mm`, top: `${11.6 + row * 36}mm`, width: '45.5mm', height: '34mm' }}>
      <div className="h-[2.4mm] w-1/2 bg-stone-200" />
      {[96, 100, 92, 98, 60].map((w) => <div key={w} className="h-[1.5mm] bg-stone-100" style={{ width: `${w}%` }} />)}
    </div>
  ));
}

function Advert({ space }: { space: SpacePrice['space'] }) {
  return (
    <div className="absolute flex flex-col justify-center p-[5mm] text-center font-sans text-white" style={ADVERT[space]}>
      <p className={`font-bold leading-tight ${space === 'dps' ? 'text-[34pt]' : 'text-[19pt]'}`}>Your advert</p>
      <p className={`mt-[1mm] leading-snug ${space === 'dps' ? 'text-[20pt]' : 'text-[11pt]'}`}>{SPACES[space].label}<br />{SPACES[space].size}</p>
    </div>
  );
}

const label = 'mt-2 text-center text-xs font-medium text-harbour/75 md:text-left';
const page = 'w-full md:w-60 lg:w-[17rem]';

/**
 * What a year's booking puts in the guide, page by page: the advert and
 * the entry that comes with it. The two smaller ones are shown sharing a
 * page; a bigger advert has pages of its own beside the entry's. Every page is the
 * width of a phone's screen, and to one scale on anything wider.
 */
export function PackagePages({ venue, picture, sample, size, price, onCapacity }: { venue: GuideVenue; picture: string; sample: string; size: 'quarter' | 'half' | 'three-quarters' | 'full'; price: SpacePrice; onCapacity: (chars: number) => void }) {
  const together = size === 'quarter' || size === 'half';
  const entry = (
    <GuidePreview venue={venue} picture={picture} sample={sample} onCapacity={onCapacity} as={size} n={together ? 1 : 2} beside={<>{size !== 'half' && size !== 'full' && <Others size={size} />}{together && <Advert space={price.space} />}</>} />
  );
  if (together)
    return (
      <figure className={page}>
        <Sheet>{entry}</Sheet>
        <figcaption className={label}>Your editorial at the top, your advert below</figcaption>
      </figure>
    );
  const spread = price.space === 'dps';
  return (
    <div className="flex w-full flex-col gap-5 md:w-auto md:flex-row md:gap-4">
      <figure className={page}>
        <Sheet>{entry}</Sheet>
        <figcaption className={label}>Your editorial</figcaption>
      </figure>
      <figure className={spread ? 'w-full md:w-[30rem] lg:w-[34rem]' : page}>
        <Sheet across={spread ? 2 : 1}>
          <div className="guide-proof">
            <div className="gp-page" style={spread ? { width: '230mm' } : undefined}><Advert space={price.space} /></div>
          </div>
        </Sheet>
        <figcaption className={label}>{spread ? 'Your advert, across two more pages' : 'Your advert, on a page of its own'}</figcaption>
      </figure>
    </div>
  );
}
