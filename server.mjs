import { createServer } from 'node:http';
import next from 'next';

/**
 * `next start`, with one repair. A page's script lives under its route
 * folder, /_next/static/chunks/app/(site)/venues/[slug]/page-….js, and
 * Next serves it only at the path exactly as Next writes it: the
 * brackets as %5B and %5D, the parentheses as they are. Railway's edge
 * passes the path on spelled otherwise, and every page under a [slug]
 * folder then failed to load in the browser. Spell it Next's way first.
 */
const port = Number(process.env.PORT ?? 3000);
/**
 * A second repair. A server action that ends in redirect() has Next fetch
 * the page it redirects to from this server, at the request's own origin:
 * https://guide.je behind Railway's edge, where this server speaks plain
 * HTTP on its port. The fetch failed ("SSL wrong version number"), and the
 * site's refresh queued by the action went with it: an event taken off the
 * site stayed in the front page's banner. `next start` tells Next where it
 * is listening; so do we.
 */
process.env.__NEXT_PRIVATE_ORIGIN ??= `http://127.0.0.1:${port}`;
const app = next({ dev: false, port });
const handle = app.getRequestHandler();

export function nextSpelling(url) {
  if (!url.startsWith('/_next/static/')) return url;
  const q = url.indexOf('?');
  const path = q === -1 ? url : url.slice(0, q);
  let decoded;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return url;
  }
  return decoded.replace(/\[/g, '%5B').replace(/\]/g, '%5D') + (q === -1 ? '' : url.slice(q));
}

/**
 * One address for the site: guide.je, as NEXT_PUBLIC_APP_URL names it.
 * The old visitor.je and the www. spellings lead there, path and all, so
 * people's links still arrive and crawlers see one site, not three. Any
 * other host (Railway's own, its health check) is served as it is.
 */
const primary = new URL(process.env.NEXT_PUBLIC_APP_URL ?? 'https://guide.je');
export function elsewhere(host) {
  const h = (host ?? '').toLowerCase().replace(/:\d+$/, '');
  if (!h || h === primary.hostname) return false;
  return h === `www.${primary.hostname}` || h === 'visitor.je' || h.endsWith('.visitor.je');
}

/**
 * A third repair. What's On and search render afresh on every request,
 * database and all, and a flood of requests for them (hundreds a second,
 * from everywhere, as on 22 November 2026) took the site down. The bare
 * pages, as a visitor with no search and no sign-in sees them, are kept
 * for a minute and handed to everyone who asks, rendered at most once a
 * minute however many ask at once. Anything personal or particular, a
 * signed-in visitor, a query, Next's own in-page requests, is rendered as
 * before.
 */
const SHARED = new Set(['/whats-on', '/search']);
/** The parameters each shared page reads; anything else in the address (a flood adds random ones to dodge caches) is ignored. */
const PARAMS = {
  '/whats-on': ['from', 'to', 'when', 'month', 'ongoing', 'q', 'venue', 'type'],
  '/search': ['from', 'to', 'when', 'kind', 'cat', 'q'],
};
const KEEP_MS = 60_000;
const MAX_KEPT = 500;
/** Pages rendered at once for sharing; past this, a request with no copy to hand is told to try again, not queued. */
const MAX_RENDERS = 4;
let rendering = 0;
const kept = new Map(); // key -> { at, status, headers, body } and/or { pending: Promise }

/*
 * Only values the pages act on count towards a copy's address: a date pick
 * they know, real dates within the guide's reach, a kind of event the site
 * has. The floods of December 2026 asked for What's On with made-up values
 * (a new one each time, so no copy was ever to hand); a made-up value is
 * dropped, as the page itself would ignore it, and they all share a copy.
 */
const WHEN = new Set(['today', 'tomorrow', 'weekend', 'week', 'month', 'dates']);
const EVENT_KINDS = new Set(['Arts & cultural', 'Business & networking', 'Charity', 'Family friendly', 'Festivals', 'Food & drink', 'Health & wellbeing', 'History & Heritage', 'Markets & fairs', 'Music', 'Nightlife', 'Outdoor', 'Participant', 'Professional & training', 'Seasonal', 'Spectator', 'Sports', 'Talks & learning']);
const DAY_MS = 86_400_000;
const isoDay = (t) => new Date(t).toISOString().slice(0, 10);
/** A day the guide could list: from yesterday to two years ahead. */
const reachable = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)) && d >= isoDay(Date.now() - DAY_MS) && d <= isoDay(Date.now() + 730 * DAY_MS);
export const VALID = {
  when: (v) => WHEN.has(v),
  from: reachable,
  to: reachable,
  month: (v) => /^\d{4}-\d{2}$/.test(v) && v >= isoDay(Date.now()).slice(0, 7) && reachable(`${v}-01`),
  ongoing: (v) => v === '1',
  q: (v) => v.length <= 60,
  venue: (v) => /^[a-z0-9][a-z0-9-]{0,79}$/.test(v),
  type: (v) => EVENT_KINDS.has(v),
  kind: (v) => /^[a-z-]{1,30}$/.test(v),
  cat: (v) => /^[a-z-]{1,30}$/.test(v),
};
/** A search word as the page reads it: extra spaces do not make a new copy. */
const tidy = (name, v) => (name === 'q' ? v.trim().replace(/\s+/g, ' ') : v.trim());

export function shareable(req) {
  if (req.method !== 'GET' || req.headers['x-guide-render']) return null;
  const url = req.url ?? '/';
  const q = url.indexOf('?');
  const path = q === -1 ? url : url.slice(0, q);
  if (!SHARED.has(path)) return null;
  if (req.headers['rsc'] || req.headers['next-router-prefetch'] || req.headers['next-action']) return null;
  if (/(?:^|;\s*)sb-[^=]*=/.test(req.headers.cookie ?? '')) return null;
  const given = new URLSearchParams(q === -1 ? '' : url.slice(q + 1));
  const keep = new URLSearchParams();
  for (const name of PARAMS[path]) {
    for (const raw of given.getAll(name).slice(0, 4)) {
      const v = tidy(name, raw);
      if (v && v.length <= 80 && VALID[name](v)) keep.append(name, v);
    }
  }
  // A date pick stands for its own dates: dates beside it are not read.
  if (keep.has('when') && keep.get('when') !== 'dates') { keep.delete('from'); keep.delete('to'); keep.delete('month'); }
  keep.sort();
  const rest = keep.toString();
  return rest ? `${path}?${rest}` : path;
}

function serveKept(entry, res) {
  res.writeHead(entry.status, { ...entry.headers, 'x-guide-shared': 'hit' });
  res.end(entry.body);
}

/** Renders the page once, by asking this server for it as Next serves it (marked, so it is not shared), and keeps it if it is a plain success. */
async function renderToMemory(path, req) {
  try {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, {
      headers: { host: req.headers.host ?? primary.hostname, 'x-guide-render': '1', 'user-agent': 'guide-shared-render', accept: 'text/html' },
      signal: AbortSignal.timeout(30_000),
    });
    const body = Buffer.from(await r.arrayBuffer());
    const headers = {};
    r.headers.forEach((v, k) => { headers[k] = v; });
    return { status: r.status, headers, body };
  } catch {
    return null;
  }
}

/** Renders a shared page and keeps it, the one render at a time for that page. */
function refresh(key, req) {
  const old = kept.get(key);
  if (rendering >= MAX_RENDERS) return Promise.resolve();
  rendering += 1;
  // Kept to a size: the oldest copies go first.
  while (kept.size >= MAX_KEPT) kept.delete(kept.keys().next().value);
  const pending = renderToMemory(key, req).finally(() => { rendering -= 1; }).then((r) => {
    if (r && r.status === 200 && r.body.length) {
      const headers = { ...r.headers };
      for (const h of ['set-cookie', 'content-length', 'transfer-encoding', 'content-encoding', 'connection']) delete headers[h];
      kept.set(key, { at: Date.now(), status: 200, headers, body: r.body });
    } else if (old?.body) kept.set(key, { ...old, at: Date.now() - KEEP_MS + 10_000 });
    else kept.delete(key);
  });
  kept.set(key, { ...(old ?? {}), pending });
  pending.finally(() => {
    const now = kept.get(key);
    if (now?.pending === pending) {
      const { pending: _p, ...rest } = now;
      if (rest.body) kept.set(key, rest);
      else kept.delete(key);
    }
  });
  return pending;
}

await app.prepare();
/**
 * A fourth: guide.je is served through Cloudflare, which marks every request
 * it passes on (cf-ray). A request for guide.je without the mark came
 * round Cloudflare, straight to Railway, as the flood of 22 November 2026
 * did: it is turned away at once, before Next does any work. Railway's own
 * hosts (its health check) are served as before. Off unless
 * CLOUDFLARE_ONLY=1: Railway's edge does not always pass Cloudflare's mark
 * on, and with it on, visitors who came through Cloudflare were refused.
 */
export function roundCloudflare(req) {
  if (process.env.CLOUDFLARE_ONLY !== '1') return false;
  const h = (req.headers.host ?? '').toLowerCase().replace(/:\d+$/, '');
  if (h !== primary.hostname && h !== `www.${primary.hostname}`) return false;
  if (req.headers['x-guide-render']) return false;
  return !req.headers['cf-ray'];
}

createServer((req, res) => {
  if (roundCloudflare(req)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', connection: 'close' });
    res.end('guide.je is served through Cloudflare.');
    return;
  }
  if (elsewhere(req.headers.host)) {
    res.writeHead(301, { location: `${primary.origin}${req.url ?? '/'}`, 'cache-control': 'public, max-age=86400' });
    res.end();
    return;
  }
  req.url = nextSpelling(req.url ?? '/');
  const key = shareable(req);
  if (!key) {
    handle(req, res);
    return;
  }
  const entry = kept.get(key);
  // A copy in hand is served at once, however busy the server, and refreshed behind it once it is a minute old.
  if (entry?.body) {
    serveKept(entry, res);
    if (Date.now() - entry.at >= KEEP_MS && !entry.pending) refresh(key, req);
    return;
  }
  // None yet: one render for everyone waiting. If the server is too busy to render it, the plain page
  // (always kept) rather than an error: a flood of new addresses then costs nothing, and a visitor
  // sees What's On, unfiltered, instead of "busy". Only with nothing at all to hand, "try again".
  (entry?.pending ?? refresh(key, req)).then(() => {
    const fresh = kept.get(key);
    const plain = kept.get(key.split('?')[0]);
    if (fresh?.body) serveKept(fresh, res);
    else if (plain?.body) {
      res.writeHead(plain.status, { ...plain.headers, 'x-guide-shared': 'plain', 'cache-control': 'no-store' });
      res.end(plain.body);
    } else {
      res.writeHead(503, { 'content-type': 'text/plain; charset=utf-8', 'retry-after': '20', 'cache-control': 'no-store' });
      res.end('guide.je is busy: please try again in a moment.');
    }
  });
}).listen(port, () => {
  console.log(`ready on ${port}`);
  // The shared pages rendered once at the start, so the first rush finds them ready.
  for (const key of SHARED) refresh(key, { headers: { host: primary.hostname } });
});
