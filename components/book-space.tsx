'use client';

import { CheckCircle2 } from 'lucide-react';
import { useEffect, useRef, useState, useTransition } from 'react';
import { bookSpace } from '@/app/booking/actions';
import { Ratecard, cardPrice } from '@/components/ratecard';
import { keyFields } from '@/components/proof-artwork';
import { SpacePictures, spacePicture } from '@/components/space-pictures';
import { PLANS, PLAN_KEYS, SPACES, editionsFrom, gst, isAnnual, monthly, total, upgradeSeasonPrice, type Plan, type SpaceKey } from '@/lib/domain/ratecard';
import { entryWith, pounds } from '@/lib/domain/space-prices';
import type { ProofKey } from '@/lib/proofs';

const field = 'mt-1 w-full rounded-md border border-harbour/20 bg-white px-3 py-2 focus:border-sea focus:outline-none focus:ring-2 focus:ring-sea/30';

/**
 * The rate card, and a booking from it: pick a price, say from which
 * edition, add the editorial upgrade to an annual advert, and ask. It is a
 * request, and says so: staff send a proposal to sign.
 */
export function BookSpace(props: {
  kind: 'venue' | 'experience';
  listingId: string;
  proofKey?: ProofKey;
  linkToken?: string;
  business: string;
  email: string;
  /** The editions still open, soonest first. */
  editions: string[];
  /** A space picked elsewhere on the page. */
  wanted?: SpaceKey | null;
}) {
  const [chosen, setChosen] = useState<{ space: SpaceKey; plan: Plan } | null>(null);
  const [first, setFirst] = useState(props.editions[0] ?? '');
  const [upgrade, setUpgrade] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);
  const [picked, setPicked] = useState(0);
  // The pictures are above the price table and the form below it.
  useEffect(() => {
    if (picked) formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [picked]);
  const { wanted } = props;
  useEffect(() => {
    if (wanted) {
      // The entry they picked comes only with all four seasons.
      setChosen((c) => ({ space: wanted, plan: c && isAnnual(c.plan) ? c.plan : 'annual' }));
      setDone(false);
    }
  }, [wanted]);

  if (!props.editions.length) return null;
  const choose = (space: SpaceKey, plan: Plan) => {
    setChosen({ space, plan });
    if (!isAnnual(plan)) setUpgrade(0);
    setDone(false);
  };
  const send = (form: FormData) =>
    start(async () => {
      setError(null);
      if (!chosen) return;
      form.set('space', chosen.space);
      form.set('plan', chosen.plan);
      form.set('first', first);
      form.set('upgradeSeasons', String(upgrade));
      form.set('listingKind', props.kind);
      form.set('listingId', props.listingId);
      if (props.proofKey) keyFields(form, props.proofKey);
      if (props.linkToken) form.set('linkToken', props.linkToken);
      const r = await bookSpace(form);
      if (r.ok) setDone(true);
      else setError(r.error);
    });
  const entry = chosen && entryWith(chosen.space);
  const sum = chosen ? total(chosen.space, chosen.plan, upgrade) : 0;

  return (
    <section id="book" className="scroll-mt-6 border-t border-harbour/10 pt-8">
      <h2 className="font-display text-2xl font-semibold text-ink">Book space in the guide</h2>
      <p className="mt-1 max-w-2xl text-sm text-harbour/65">Choose a space, or a price below, to ask for it. We check it is free and send you a proposal to sign: nothing is booked or charged until you do.</p>
      <div className="mt-5">
        <SpacePictures
          chosen={chosen?.space}
          onPick={(space) => {
            choose(space, chosen?.plan ?? 'one');
            setPicked((n) => n + 1);
          }}
        />
      </div>
      <div className="mt-8"><Ratecard chosen={chosen} onChoose={choose} /></div>
      <p className="mt-2 text-xs text-harbour/55">Totals for the seasons booked, before 5% GST. Annual is four seasons; monthly is by direct debit over 12 months.</p>

      {done ? (
        <div role="status" className="mt-6 max-w-2xl rounded-lg bg-white p-6 ring-1 ring-harbour/10">
          <p className="flex items-center gap-2 font-semibold text-ink"><CheckCircle2 aria-hidden="true" className="h-5 w-5 text-sea" /> Thank you: we have your request</p>
          <p className="mt-1 text-sm text-harbour/75">We will send you a proposal to sign. To ask for something else, choose another price above.</p>
        </div>
      ) : chosen ? (
        <form
          ref={formRef}
          onSubmit={(e) => {
            e.preventDefault(); // not a form action, which would clear what they typed when something is wrong
            send(new FormData(e.currentTarget));
          }}
          className="mt-6 max-w-2xl space-y-4 rounded-lg bg-white p-6 text-sm ring-1 ring-harbour/10"
        >
          <div className="flex items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- as in SpacePictures */}
            <img src={spacePicture(chosen.space)} alt="" className="aspect-[23/16.5] w-32 rounded object-cover ring-1 ring-harbour/15" />
            <p className="text-base font-semibold text-ink">{SPACES[chosen.space].label}, {PLANS[chosen.plan].label.toLowerCase()}<span className="block text-xs font-normal text-harbour/65">{SPACES[chosen.space].size}</span></p>
          </div>
          {entry && <p className="rounded-md bg-sea/10 p-3 text-ink">{isAnnual(chosen.plan) ? `You also get a ${entry} entry in the guide, for all four seasons.` : `Book all four seasons and you also get a ${entry} entry in the guide.`}</p>}
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              How long for
              <select value={chosen.plan} onChange={(e) => choose(chosen.space, e.target.value as Plan)} className={field}>
                {PLAN_KEYS.map((p) => <option key={p} value={p}>{PLANS[p].label}, {cardPrice(chosen.space, p)}{p === 'dd' ? ' a month' : ''}</option>)}
              </select>
            </label>
            <label className="block">
              {isAnnual(chosen.plan) || chosen.plan !== 'one' ? 'Starting with' : 'Edition'}
              <select value={first} onChange={(e) => setFirst(e.target.value)} className={field}>
                {props.editions.map((e) => <option key={e}>{e}</option>)}
              </select>
              {chosen.plan !== 'one' && <span className="mt-1 block text-xs text-harbour/60">{editionsFrom(first, PLANS[chosen.plan].seasons).join(', ')}</span>}
            </label>
            {isAnnual(chosen.plan) && (
              <label className="block">
                Editorial upgrade to a half page
                <select value={upgrade} onChange={(e) => setUpgrade(Number(e.target.value))} className={field}>
                  <option value={0}>No, thank you</option>
                  {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n === 4 ? 'All 4 seasons' : `${n} season${n === 1 ? '' : 's'}`}, {pounds(upgradeSeasonPrice(n, chosen.plan) * n)}</option>)}
                </select>
                <span className="mt-1 block text-xs text-harbour/60">100 words about you, full width</span>
              </label>
            )}
            <label className="block">Business<input name="business" required maxLength={200} defaultValue={props.business} className={field} /></label>
            <label className="block">Your name<input name="name" required maxLength={200} autoComplete="name" className={field} /></label>
            <label className="block">Email<input name="email" type="email" required maxLength={320} autoComplete="email" defaultValue={props.email} className={field} /></label>
            <label className="block">Phone <span className="text-harbour/55">(optional)</span><input name="phone" type="tel" maxLength={60} autoComplete="tel" className={field} /></label>
          </div>
          <label className="block">Anything we should know <span className="text-harbour/55">(optional)</span><textarea name="note" rows={2} maxLength={1000} className={field} /></label>
          <p className="text-ink">
            <b>{pounds(sum)}</b> before GST, {pounds(sum + gst(sum))} with it{chosen.plan === 'dd' && `: about ${pounds(monthly(sum))} a month before GST`}
          </p>
          {error && <p role="alert" className="rounded-md bg-red-50 p-3 text-red-800">{error}</p>}
          <button type="submit" disabled={pending} className="rounded-full bg-harbour px-6 py-3 font-semibold text-white hover:bg-sea disabled:opacity-50">{pending ? 'Sending…' : 'Ask to book'}</button>
        </form>
      ) : null}
    </section>
  );
}
