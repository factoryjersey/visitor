'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import type { GuideEvent, GuideVenue, VenueFrame } from '@/lib/domain/guide-entry';
import { EVENTS, Frame, HighlightBody, VenueBox, VenueFullBody, venueSection } from './book';

export type ProofSubject = { kind: 'venue'; venue: GuideVenue } | { kind: 'event'; event: GuideEvent };

/** How the words sit in their frame: they fit, or run over by about so many characters. */
export type Fit = { fits: true } | { fits: false; over: number };

const COPY = '.gp-venue-copy, .gp-highlight-copy, .gp-event-copy';

/**
 * Whether the frame overflows with the given words, measured on a copy of
 * the page laid out off screen, so the page the client sees is never
 * touched: how many characters must go, found by halving.
 */
function measure(page: HTMLElement, copy: string): Fit {
  const ghost = page.cloneNode(true) as HTMLElement;
  ghost.style.cssText += ';position:absolute;left:-10000px;top:0;visibility:hidden;';
  document.body.appendChild(ghost);
  try {
    const frame = ghost.querySelector<HTMLElement>('.gp-venue-text') ?? ghost.querySelector<HTMLElement>('[data-measure]') ?? ghost.querySelector<HTMLElement>('.gp-content');
    const words = ghost.querySelector<HTMLElement>(COPY);
    if (!frame || !words) return { fits: true };
    const over = () => frame.scrollHeight > frame.clientHeight + 1;
    words.textContent = copy;
    if (!over()) return { fits: true };
    let lo = 0;
    let hi = copy.length;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      words.textContent = copy.slice(0, mid);
      if (over()) hi = mid - 1;
      else lo = mid;
    }
    return { fits: false, over: copy.length - lo };
  } finally {
    ghost.remove();
  }
}

/**
 * A client's entry as the edition prints it, on its page: a full-page
 * venue, a box at the size booked, or an event's highlight page, with the
 * words and picture as they stand in the editor. Reports whether the
 * words fit as they change.
 */
export function ProofPage({ subject, copy, picture, onFit }: { subject: ProofSubject; copy: string; picture: string; onFit: (f: Fit) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState(false);
  useLayoutEffect(() => {
    void document.fonts.ready.then(() => setFonts(true));
  }, []);
  useLayoutEffect(() => {
    const page = ref.current?.querySelector<HTMLElement>('.gp-page');
    if (page) onFit(measure(page, copy));
  }, [copy, picture, fonts, onFit, subject]);

  let body: React.ReactNode;
  let section = EVENTS;
  if (subject.kind === 'event') {
    body = <HighlightBody e={{ ...subject.event, extendedCopy: copy, preview: picture }} />;
  } else {
    const v = { ...subject.venue, copy, options: [copy], preview: picture };
    section = venueSection(v.section);
    body =
      v.size === 'full' ? (
        <VenueFullBody v={v} />
      ) : (
        <div className="gp-content gp-grid gp-grid8 gp-venue-grid">
          <VenueBox c={{ ...v, frame: v.size as VenueFrame }} strict />
        </div>
      );
  }
  return (
    <div ref={ref} className="guide-proof">
      <Frame page={{ section, body }} n={1} />
    </div>
  );
}

/**
 * A venue's entry as the guide would set it from the words given: at the
 * size booked, or as a listing box on the grid of sixteen when nothing is
 * booked. The copy is fitted as the guide fits it, the fullest run of
 * whole sentences the frame takes; our editors write the printed words,
 * so this shows the shape, not the final wording.
 */
export function GuidePreview({ venue, picture, sample, onCapacity, as, n = 1, beside }: { venue: GuideVenue; picture: string; sample?: string; onCapacity?: (chars: number) => void; as?: PreviewSize; /** The page number: even is a left-hand page. */ n?: number; /** What else is on the page, placed by its own styles. */ beside?: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [fonts, setFonts] = useState(false);
  useLayoutEffect(() => {
    void document.fonts.ready.then(() => setFonts(true));
  }, []);
  // How many characters of their words the frame takes, with the details as they now are: measured, not guessed.
  useLayoutEffect(() => {
    const page = ref.current?.querySelector<HTMLElement>('.gp-page');
    if (page && onCapacity) onCapacity(capacity(page, sample ?? ''));
  }, [venue, picture, fonts, sample, onCapacity]);
  const v = { ...venue, preview: picture };
  const section = venueSection(v.section);
  // The size shown: the one asked for, else the venue's own; an eighth is a listing box on the grid of eight, a sixteenth on the grid of sixteen.
  const size: PreviewSize = as ?? (v.size === 'listing' || v.size === 'directory' ? 'sixteenth' : (v.size as PreviewSize));
  const body =
    size === 'eighth' ? (
      <div className="gp-content gp-grid gp-grid8 gp-venue-grid">
        <VenueBox c={{ ...v, frame: 'listing' }} />
      </div>
    ) : size === 'full' ? (
      <VenueFullBody v={v} />
    ) : size === 'sixteenth' ? (
      <div className="gp-content gp-grid gp-grid16 gp-venue-grid">
        <VenueBox c={{ ...v, frame: 'listing' }} />
      </div>
    ) : (
      <div className="gp-content gp-grid gp-grid8 gp-venue-grid">
        <VenueBox c={{ ...v, frame: size as VenueFrame }} />
      </div>
    );
  return (
    <div ref={ref} className="guide-proof">
      <Frame page={{ section, body: <>{body}<Others size={size} left={n % 2 === 0} advert={!!beside} />{beside}</> }} n={n} />
    </div>
  );
}

/** How many of the grid's rows an entry takes, across both columns; the listing boxes take one of the two columns. */
const ROWS: Record<PreviewSize, number> = { sixteenth: 1, eighth: 1, quarter: 1, half: 2, 'three-quarters': 3, full: 4 };

/**
 * The rest of the page, greyed out: the other places' listings that fill
 * the grid round this entry, so its size reads against them. Placed as
 * .gp-grid8 and .gp-grid16 are (app/globals.css). An advert sharing the
 * page takes the bottom right quarter, or the half under a half.
 */
function Others({ size, left, advert }: { size: PreviewSize; left: boolean; advert: boolean }) {
  const small = size === 'sixteenth';
  const [rows, pitch] = small ? [8, 17.925] : [4, 36];
  const box = small || size === 'eighth';
  const cells: [row: number, column: number][] = [];
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < 2; column++) {
      if (row < ROWS[size] && (!box || column === 0)) continue;
      if (advert && (size === 'half' || (row >= 2 && column === 1))) continue;
      cells.push([row, column]);
    }
  return cells.map(([row, column]) => (
    <div key={`${row}-${column}`} aria-hidden="true" className={`absolute border-t border-stone-300 ${small ? 'space-y-[1.3mm] pt-[1.4mm]' : 'space-y-[1.8mm] pt-[2mm]'}`} style={{ left: `${(left ? 7.9 : 12) + column * 49.4}mm`, top: `${11.6 + row * pitch}mm`, width: '45.5mm' }}>
      <div className={`w-1/2 bg-stone-200 ${small ? 'h-[2mm]' : 'h-[2.4mm]'}`} />
      {(small ? [96, 100, 60] : [96, 100, 92, 98, 60]).map((w) => <div key={w} className={`bg-stone-100 ${small ? 'h-[1.4mm]' : 'h-[1.5mm]'}`} style={{ width: `${w}%` }} />)}
    </div>
  ));
}

/** The sizes a venue's entry can be shown at, smallest first. */
export type PreviewSize = 'sixteenth' | 'eighth' | 'quarter' | 'half' | 'three-quarters' | 'full';

/** The most characters of text like theirs the frame holds, found by halving on a copy of the page off screen. */
function capacity(page: HTMLElement, sample: string): number {
  const words = sample.replace(/\s+/g, ' ').trim() || 'Words about the place, what to see and do there, and why a visitor would go.';
  let text = words;
  while (text.length < 4000) text = `${text} ${words}`;
  const fit = measure(page, text);
  return fit.fits ? text.length : text.length - fit.over;
}
