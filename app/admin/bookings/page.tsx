import { desc } from 'drizzle-orm';
import Link from 'next/link';
import { db } from '@/lib/db';
import { spaceBookings } from '@/lib/db/schema';
import { PLANS, SPACES } from '@/lib/domain/ratecard';
import { pounds } from '@/lib/domain/space-prices';
import { sendAgain } from './actions';

export const dynamic = 'force-dynamic';

const when = (d: Date) => d.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Jersey' });

/** Space businesses have asked to book, and the proposal each raised in FactoryOS. */
export default async function Bookings() {
  const rows = await db.select().from(spaceBookings).orderBy(desc(spaceBookings.createdAt)).limit(200);
  return (
    <div className="space-y-4">
      <h1 className="font-display text-3xl">Bookings</h1>
      <p className="max-w-3xl text-sm text-stone-600">Space businesses have asked to book from the rate card. Each raises a draft contract in FactoryOS, to check and send for signature there. Nothing is confirmed until they sign.</p>
      {!rows.length && <p className="text-sm text-stone-500">None yet.</p>}
      <ul className="divide-y divide-stone-100 rounded border border-stone-200 bg-white text-sm empty:hidden">
        {rows.map((b) => (
          <li key={b.id} className="grid gap-3 p-4 md:grid-cols-[1fr_1fr_16rem]">
            <div>
              <p className="font-semibold">{b.business}</p>
              <p className="text-stone-600">{b.contactName}, <a href={`mailto:${b.email}`} className="underline">{b.email}</a>{b.phone && `, ${b.phone}`}</p>
              <p className="text-xs text-stone-500">{when(b.createdAt)}, from <Link href={b.listingPath} className="underline">{b.listingName}</Link></p>
            </div>
            <div>
              <p>{SPACES[b.space].label}, {PLANS[b.plan].label.toLowerCase()}{b.upgradeSeasons > 0 && `, editorial upgrade for ${b.upgradeSeasons} season${b.upgradeSeasons === 1 ? '' : 's'}`}</p>
              <p className="text-stone-600">{b.editions.join(', ')}</p>
              <p className="text-stone-600">{pounds(b.totalPence)} before GST</p>
              {b.note && <p className="mt-1 text-stone-600">“{b.note}”</p>}
            </div>
            <div className="space-y-2">
              {b.factoryosUrl && <a href={b.factoryosUrl} className="font-medium text-emerald-800 underline">{b.contract ?? 'Choose the client in FactoryOS'}</a>}
              {b.problem && !b.contract && <p className="text-amber-800">{b.problem}</p>}
              {!b.contract && (
                <form action={sendAgain}>
                  <input type="hidden" name="id" value={b.id} />
                  <button type="submit" className="rounded border border-stone-300 px-3 py-1 hover:bg-stone-100">{b.raisedAt ? 'Check again' : 'Send again'}</button>
                </form>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
