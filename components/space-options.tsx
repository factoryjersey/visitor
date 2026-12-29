'use client';

import { Check } from 'lucide-react';
import { useCallback, useState, useTransition } from 'react';
import { requestSpace } from '@/app/proof/actions';
import { GuidePreview, type PreviewSize } from '@/components/guide/proof-page';
import { PackagePages, Sheet } from '@/components/package-pages';
import { keyFields } from '@/components/proof-artwork';
import { copyOptions, type GuideVenue } from '@/lib/domain/guide-entry';
import { SPACES, type SpaceKey } from '@/lib/domain/ratecard';
import { SPACE_PRICES, pounds } from '@/lib/domain/space-prices';
import type { ProofKey } from '@/lib/proofs';

/** The entries that come with a year of adverts, and what each has room for. */
const PACKAGES = [
  { size: 'quarter', label: '¼ page', pitch: 'Your picture beside your words, and a quarter-page advert.' },
  { size: 'half', label: '½ page', pitch: 'A picture above, room to say more, and a half-page advert.' },
  { size: 'three-quarters', label: '¾ page', pitch: 'A large picture, a full description, and a full-page advert.' },
  { size: 'full', label: 'Full page', pitch: 'A page for your whole story, and a double-page advert.' },
] as const;
const SMALLER = [
  { size: 'sixteenth', label: '1/16 page', pitch: 'Free, for the places we choose to feature in each edition.' },
  { size: 'eighth', label: '1/8 page', pitch: 'Twice the room for your words.' },
] as const;

const first = (t: string) => (t.replace(/\s+/g, ' ').trim().match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();

/**
 * Every size a venue can have in the guide, each showing its own entry set
 * at that size from its words. The bigger ones come with a year of
 * adverts, so each is shown with its advert, on the pages they take, with
 * its price and a way to book it; then the listing boxes. The space they
 * have is marked.
 */
export function SpaceOptions(props: {
  venue: GuideVenue;
  picture: string;
  /** Their words, as the website will have them: what a bigger space has room to print. */
  words: string;
  /** The size they have, or null when they are not in the guide. */
  current: PreviewSize | null;
  editions: string[];
  listingId: string;
  proofKey?: ProofKey;
  linkToken?: string;
  /** Chooses the advert that brings an entry of this size, in the rate card below. */
  onBook: (space: SpaceKey) => void;
}) {
  const [room, setRoom] = useState<Partial<Record<PreviewSize, number>>>({});
  const [asking, setAsking] = useState<PreviewSize | null>(null);
  const [sent, setSent] = useState<PreviewSize[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const onRoom = useCallback((size: PreviewSize) => (n: number) => setRoom((r) => (r[size] === n ? r : { ...r, [size]: n })), []);

  const options = copyOptions({ guideCopy: null, summary: null, description: props.words });
  const ask = (size: PreviewSize, form: FormData) =>
    start(async () => {
      setError(null);
      form.set('size', size);
      form.set('listingId', props.listingId);
      if (props.proofKey) keyFields(form, props.proofKey);
      if (props.linkToken) form.set('linkToken', props.linkToken);
      const r = await requestSpace(form);
      if (r.ok) {
        setSent((s) => [...s, size]);
        setAsking(null);
      } else setError(r.error);
    });

  const entry = (size: PreviewSize) =>
    size === 'sixteenth' ? { ...props.venue, copy: first(props.words), options: [first(props.words)] } : { ...props.venue, copy: options[0] ?? '', options };
  const yours = <span className="rounded-full bg-sea px-2 py-0.5 text-xs font-medium text-white">Yours</span>;

  return (
    <section className="border-t border-harbour/10 pt-8">
      <h2 className="font-display text-2xl font-semibold text-ink">{props.current === null ? 'Get featured in the guide' : props.current === 'sixteenth' ? 'Get featured more prominently' : 'Your space in the guide'}</h2>
      <p className="mt-1 max-w-2xl text-sm text-harbour/65">Book an advert for all four seasons and you also get a bigger editorial entry, set from your words and your picture. This is what you get with each; where they sit in the guide can change from one edition to the next.{(props.current === null || props.current === 'sixteenth') && ' We choose the free listings afresh for each edition: booking space makes sure of your place.'}</p>
      <div className="mt-6 space-y-12 md:space-y-10">
        {PACKAGES.map(({ size, label, pitch }) => {
          const price = SPACE_PRICES[size]!;
          return (
            <article key={size} className="flex flex-col gap-5 md:gap-6 xl:flex-row">
              {/* Edge to edge on a phone, as near a printed page as the screen allows. */}
              <div className="-mx-4 md:mx-0 md:shrink-0">
                <PackagePages venue={entry(size)} picture={props.picture} sample={props.words} size={size} price={price} onCapacity={onRoom(size)} />
              </div>
              <div className="max-w-sm">
                <h3 className="flex flex-wrap items-center gap-2 font-display text-xl font-semibold text-ink">{SPACES[price.space].label} advert and {label.toLowerCase()} editorial {size === props.current && yours}</h3>
                <p className="mt-1 text-sm text-harbour/75">{pitch}</p>
                <p className="mt-3 text-ink">
                  <span className="text-lg font-semibold">{pounds(price.season)}</span> a season, {pounds(price.year)} for all four
                </p>
                {room[size] !== undefined && <p className="mt-1 text-xs text-harbour/65">Your editorial has room for about {room[size]} characters</p>}
                <a href="#book" onClick={() => props.onBook(price.space)} className="mt-4 block rounded-full bg-harbour px-5 py-3 text-center text-sm font-semibold text-white hover:bg-sea md:inline-block">
                  Book this package
                </a>
              </div>
            </article>
          );
        })}
      </div>

      <h3 className="mt-12 font-display text-lg font-semibold text-ink">Listings without an advert</h3>
      <div className="mt-4 grid max-w-xl grid-cols-2 gap-4">
        {SMALLER.map(({ size, label, pitch }) => (
          <article key={size} className={`flex min-w-0 flex-col rounded-lg bg-white p-3 ring-1 ${size === props.current ? 'ring-2 ring-sea' : 'ring-harbour/10'}`}>
            <div className="flex items-baseline justify-between">
              <h4 className="font-semibold text-ink">{label}</h4>
              {size === props.current ? yours : size === 'sixteenth' ? <span className="text-xs font-semibold text-sea">Free</span> : null}
            </div>
            <div className="mt-2"><Sheet><GuidePreview venue={entry(size)} picture={props.picture} sample={props.words} onCapacity={onRoom(size)} as={size} /></Sheet></div>
            <p className="mt-2 text-xs text-harbour/70">{pitch}</p>
            {room[size] !== undefined && <p className="mt-1 text-xs text-harbour/65">About {room[size]} characters of your words</p>}
            <div className="mt-auto pt-3">
              {size === 'sixteenth' || size === props.current ? null : sent.includes(size) ? (
              <p className="flex items-center gap-1 text-sm text-sea"><Check className="h-4 w-4" aria-hidden="true" /> Asked: we will be in touch</p>
            ) : asking === size ? (
              <form action={(f) => ask(size, f)} className="space-y-2 text-sm">
                <label className="block">
                  <span className="text-xs text-harbour/65">Which edition</span>
                  <select name="edition" className="mt-0.5 w-full rounded border border-harbour/20 px-2 py-1">
                    {props.editions.map((e) => <option key={e}>{e}</option>)}
                  </select>
                </label>
                <textarea name="note" rows={2} placeholder="Anything we should know (optional)" className="w-full rounded border border-harbour/20 px-2 py-1" />
                <div className="flex items-center gap-2">
                  <button type="submit" disabled={pending} className="rounded-full bg-harbour px-3 py-1.5 text-xs font-semibold text-white hover:bg-sea disabled:opacity-60">{pending ? 'Sending…' : 'Send'}</button>
                  <button type="button" onClick={() => setAsking(null)} className="text-xs text-harbour/60 hover:text-brand">Cancel</button>
                </div>
              </form>
            ) : (
              <button type="button" onClick={() => setAsking(size)} className="w-full rounded-full bg-harbour px-3 py-2 text-sm font-semibold text-white hover:bg-sea">
                Ask about this space
              </button>
            )}
          </div>
          </article>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
      <p className="mt-3 text-xs text-harbour/65">Prices exclude GST.</p>
    </section>
  );
}
