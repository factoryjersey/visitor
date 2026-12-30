# Guide.je

Listings and publication builder for the official Jersey visitor guide and
map: What's On and the venues that host it, drawn from Visit Jersey's
directory, chosen by a person, and printed.

Background on the source, and every trap found using it, is in
[docs/visit-jersey.md](docs/visit-jersey.md).

## Stack

Matches factoryOS so the two can be joined later:

- Next.js 15 (App Router), TypeScript strict
- Postgres via Drizzle ORM (Supabase in production, like factoryOS)
- Supabase Auth (Google or password); who may sign in, and as what, is a `users` table here
- Tailwind, Zod, Vitest
- Leaflet on OpenStreetMap tiles for the map

## Running it

```bash
pnpm install
cp .env.example .env              # database, Supabase keys, app URL
pnpm db:migrate
pnpm import:visit-jersey          # the whole directory, ~2 minutes, paced
pnpm dev
```

`pnpm seed:sample` imports the invented sample in `tests/fixtures/` instead,
for working without network access. It is not real data.

Behind a proxy, Node's `fetch` needs `NODE_USE_ENV_PROXY=1` to use
`HTTPS_PROXY`.

## Accounts and roles

Supabase proves who somebody is; the `users` table decides whether they get
in, and as what (`lib/auth/roles.ts`):

| Role | Can |
|---|---|
| superadmin | everything, and is the only one who makes staff |
| staff | the editing side under `/admin`: review, inclusion, the guide and its exports, provider accounts |
| provider | their own business's listings under `/account`, and its team |

Accounts are invite only. An invite (`/admin/people`, or a provider's
`/account/team`) makes the account and a link to set a password, shown once
to whoever made it to pass on; we send no email. Signing in with Google as
the invited address works without the link. The first superadmin is whoever
signs in as an address in `SUPERADMIN_EMAILS`, or
`pnpm auth:create-user --email=… --password='…'`.

Middleware sends anyone signed out of `/admin` or `/account` to `/login`.
Every page and server action checks the role for itself; a provider who
finds an `/admin` URL gets a 404. An address Supabase has not confirmed
never matches an account, so a self-made sign-up with somebody else's
address gets nothing. Forgotten passwords go by Supabase's own email.

Guide.je has its own Supabase project, separate from factoryOS. On it:

- add `<NEXT_PUBLIC_APP_URL>/auth/callback` to Auth → URL Configuration →
  Redirect URLs, or Google sign-in and password reset return to the wrong place;
- for Google sign-in, enable Google under Auth → Providers.

Who included or left out each entry, and who last edited it, is recorded
and shown on its page.

## Providers' listings

A business (`businesses`) looks after listings: venues, events, tours. Its
people add them under `/account`, and staff can hand an imported listing to
a business on its admin page ("Looked after by").

- A new listing arrives as `review = pending`: hidden from the site, the
  guide and the admin lists, waiting in `/admin/review`. Its business can
  keep editing it until staff approve or turn it down (with a note they see).
- Once approved, a provider's edit no longer writes the listing. It waits in
  `listing_changes`, one open change per listing, and `/admin/review` shows
  it field by field against the live version.
- Whatever a provider wrote is locked, so the next import keeps their answer.
- Providers write only what the listing is (`PROVIDER_FIELDS` in
  `lib/domain/listing-form.ts`). Our copy, the guide section, inclusion,
  highlights and print overrides stay with staff.
- A business that lists a tour becomes a tour provider for the guide's key.
- "Copy as a new event" on a provider's event or tour opens the new form
  filled in from it, dates blank: the same thing again, on new dates.

## Claims

Venues, organisers and tour operators find their way in from the public
site: `/list` (linked in the footer) to search for their listing or ask for
an account, and the "Claim it" links on event and tour pages, shown while
nobody looks after the listing. A claim (`claims`) is a request, so
accounts stay invite only:

- A honeypot field and a minimum time to fill the form keep bots out; one
  address may have five open requests.
- Staff see them in `/admin/claims`, with any account the person already
  has and businesses their email or name suggests. Approving gives the
  listing (and, for a venue, its upcoming events nobody looks after) to the
  chosen business, or a new one named from the claim, and makes an invite
  for someone without an account: a link to copy, or send with the
  prefilled email. Someone already on that business's team needs nothing.

## Check your listing

`/check-your-listing` is where emails to businesses in the guide send them,
one address for everybody (`lib/check-listing.ts`). They type their email; if
it is the one on a venue or tour in the guide, or a tour provider's, or
already has a client account, we email a sign-in link. The page says the same
either way. The link works once, opens a page with a button (mail scanners
open links), and only pressing it makes the account and gives it the listings
at that address. Never a staff address. Anyone else is sent to `/list`.

A business we email can have a link of its own instead, `/listing/<token>`
(`listing_links`, `lib/listing-links.ts`): its listings, opened with no
sign-in, for 90 days. Whoever holds it can see them, send changes for review
and ask about space, and nothing else: it never opens an account. FactoryOS
makes the token (32 random bytes, base64url) and sends the email; only its
SHA-256 is kept here.

Having checked the listing ("My listing is right", or changes sent for
review), they see the bigger spaces, and beneath them the whole rate card
to book from (`#book`).

## Booking space

The rate card is `lib/domain/ratecard.ts`, its pictures `public/ratecard`. A bigger
entry comes only with an advert booked for all four seasons. A business books from its listing's
page: by its own link, by a proof's link, or signed in. It is a request, not a
sale: kept in `space_bookings`, emailed to staff, and posted to FactoryOS
(`lib/integrations/factoryos`), which raises a draft contract for staff to check
and send to be signed. Admin > Bookings lists them, with a button to send again
any that did not get there.

It needs `FACTORYOS_BOOKING_SECRET` here to be the same as
`GUIDE_JE_BOOKING_SECRET` in FactoryOS (`openssl rand -base64 32`). Without it
bookings are still kept and emailed. FactoryOS has the same prices as products
coded `vg-*`, and notes on the contract where the two differ: change both.

## Email

Through Resend (`lib/email`), when `RESEND_API_KEY` is set; without it
nothing is sent and invite links are shown to copy, as before. A failed
send never stops what caused it, and an invite link is always shown too.

- Invites, from People, a provider's team page and approved claims.
- A new claim: to staff (`STAFF_NOTIFY_EMAILS`, else every staff account),
  replying straight to the claimant; and a "we have your request" to them.
- A claim approved (for someone with an account; others get the invite)
  or turned down. Our note on a turned-down claim stays ours.
- The weekly What's On email, below.

## The weekly email

Visitors sign up for What's on in the coming week, every Thursday
morning (`subscribers`, `lib/subscribers.ts`, `lib/newsletter.ts`):

- **Signing up.** The front page offers it once, in a card in the
  corner a few seconds into someone's first visit (remembered in the
  browser); it takes no focus and closes with Escape. `/subscribe`,
  linked in the footer, is the same form for anyone who closed it. Not
  shown while `RESEND_API_KEY` is unset, as nothing could confirm it.
- **Double opt-in.** A new address is `pending` and gets one email
  asking to confirm; only `subscribed` addresses get the weekly email.
  The email's link opens a page with a button, as link checkers open
  every link. The form needs JavaScript: a script-less bot signed up
  some 260 strangers in December 2026.
  Asking again within ten minutes sends nothing more, and past 200
  confirmations in an hour we stop and say to try later (a bot feeding
  the form). Whether an address was already on the list is never said.
- **Leaving.** Every weekly email has an unsubscribe link to a page with
  a button (link checkers open every link, so the link alone does
  nothing), and a one-click `List-Unsubscribe` header (RFC 8058) that
  mail apps POST to `/api/unsubscribe`. A row that leaves is kept,
  `unsubscribed`; signing up again asks for confirmation again.
- **The email.** The seven days from the day it is sent: up to three
  highlights with their pictures, then everything else day by day as
  What's On lists it (unique events, nothing the site hides by
  default), forty at most, and a link to the week on the site. Nothing
  on, no email.
- **Sending.** `pnpm email:weekly`, in batches of a hundred through
  Resend's batch API. Each batch is marked as sent (`last_sent_for`) as
  it goes, so running it again that week sends nobody a second copy;
  only a failed batch is tried again. `--preview week.html` writes the
  email to a file and sends nothing; `--to you@example.com` sends one
  copy to that address only.

Railway's `weekly-email` service runs `pnpm email:weekly` on Thursdays at
07:13 UTC (08:13 in summer, 07:13 in winter, Jersey time).

## How it fits together

| | |
|---|---|
| `places` | The canonical record, one per front door. Every Visit Jersey place type is imported, not just venues, so an event can be linked to whichever listing hosts it. |
| `events` | What's On. Linked to a venue in `places` where one can be identified. |
| `source_records` | Every listing as Visit Jersey gave it, whole, with `modified_gmt` and `portal_last_synced`. A listing that disappears is flagged `present = false`, never deleted. |
| `inclusion` | `candidate` / `included` / `excluded`, on both places and events. Only a person sets it; an import never touches it. |
| `guide_copy`, `inclusion_note` | Ours. Survive every re-import. |
| `field_sources`, `locked_fields` | Where each field came from, and which a person has corrected. An import never writes a locked field. |

An event is linked to a venue only when the listing is within 250m **and**
the venue text begins with its name (`lib/domain/venue-match.ts`). The pin
alone links Hamptonne Museum's events to the holiday flat in its stable
block. Anything else is left for a person to set on the event page, and a
venue set by hand is locked.

## Other event sources

Visit Jersey misses much of what is on, the smaller one-off nights above
all, so `pnpm import:events` adds events from elsewhere after it:

| Source | How | Goes on the site |
|---|---|---|
| Jersey Arts Centre | Ticketsolve's public feed, `artscentre.ticketsolve.com/shows.xml` | straight away |
| Jersey Opera House | the same, `jerseyoperahouse.ticketsolve.com/shows.xml` | straight away |
| Eventbrite | the schema.org Event data on its Jersey listing pages and each event's page | after review in `/admin/review` |
| Jersey Charities diary | its diary page, read as written, and each entry's page for the description | after review |
| Island Ticket Hut | The Events Calendar's WordPress API, `/wp-json/tribe/events/v1/events`; Guernsey's nights left out by postcode, a show's performances joined (`lib/integrations/tribe-events`, any such site is a line in `SITES`) | after review |
| Jersey Bulls | the fixtures page, `bulls.je/fixtures/?team=all`: home matches only (Jersey named first), men, women and U23 | straight away |
| Jersey RFC | the fixtures and results page, `jrfc.je/results/`: home matches still to be played | straight away |

A show sold night by night ("Legally Blonde Tuesday 1st December", "…
Wednesday 2nd December") or as a matinee and an evening is one event with
every date, whichever source it comes from: same venue, same title once
the words naming the performance are taken out (`lib/domain/join-runs.ts`).
The nights' own events come off the site with a note saying where they went.

After the sources, anything still to come without a picture of its own
gets one, in this order (`lib/images/fallback.ts`, `lib/integrations/stock`):

1. its organiser's fallback picture, when staff have set one (the Bulls
   and Jersey RFC have their own photographs, credited to the club);
2. its venue's: the fallback staff set on the venue page, or failing that
   the venue's own Visit Jersey picture;
3. a royalty-free stock photograph: Pexels when `PEXELS_API_KEY` is set,
   otherwise Openverse's public-domain ones, searched for by what the
   listing is and credited on the page as illustrative.

A fallback set as a link to someone else's site is copied into our storage,
so it does not break when they move theirs. A source's own picture, or one
a person chose, always wins. Stock and club photographs stay out of print.

Then two passes by Claude for the printed guide (`lib/integrations/claude`):

- **Guide snippets** (`print-line.ts`): two sentences summing up each event,
  the first at most 80 characters and able to stand alone, both at most
  170. Written again only when the event's words change; one a person has
  set in quick edit or on the admin print form is never replaced.
- **Pictures with text** (`image-text.ts`): each event picture is looked at
  once; posters, flyers and pictures with titles or dates over them stay on
  the website but are not printed, as they crop badly.

Both need `ANTHROPIC_API_KEY`; without it they are skipped and the guide
falls back to whole sentences of the listing's own copy.

Each match gets copy of its own from Claude (`lib/integrations/claude/fixture.ts`),
a line about the two clubs meeting and the card's sentence, written once
and kept until the opponent, competition or ground changes. Without a key,
a plain line naming both sides.

An event another source already gave us (a date in common and most of the
title, `lib/domain/event-match.ts`) is linked to it, not repeated, and the
second source only fills what the first left empty; Visit Jersey links an
event the same way when it lists one Eventbrite had first, and approves
it. Each source's own records are kept in `source_records`. Anybody can
post on Eventbrite, so its events wait for staff; `/admin/review` approves
them one by one or all at once.

Events that arrive without types, from Eventbrite and the charities' diary
above all, are typed from their own words (`lib/domain/categorise.ts`):
Visit Jersey's labels, plus Charity, Nightlife, Talks & learning, Markets &
fairs, and Business & networking, which marks what is not for visitors so
it is quick to turn down in review and never offered as a public filter.

Railway's `import` service runs `pnpm import:visit-jersey`, then
`pnpm seed:provider-codes`, then `pnpm import:events`, daily at 05:17 UTC.
`pnpm import:events --only <step>` runs one part: a source, or `stock`
(pictures), `print-lines` (snippets) or `pictures` (the text check).

## Public site

The site visitors see is at the root, with no sign-in:

- `/` — the lead highlight, what's coming up, tours on particular dates
- `/whats-on` — events: one-off and dated by default; the "Include ongoing
  events" tick adds exhibitions, daily attractions and weekly sessions
- `/tours` — tours on particular dates by default; the tick adds those
  bookable any day
- `/whats-on/[slug]`, `/tours/[slug]` — the listing, all its dates,
  booking and directions; events carry schema.org Event data
- `/venues` — venues and businesses with events or tours coming up; "See
  all" lists every one we have (all of Visit Jersey's), by the guide's
  sections, the Visitor guide featured first
- `/organisers`, `/organisers/[slug]` — who puts events on, and what they have coming up

Listing headings are in title case on the site and in print
(`printTitle` in `lib/domain/house-style.ts`), keeping acronyms and names
as their source wrote them.

Staff signed in see a pencil on every event and tour page for quick fixes
(picture, categories, title, card sentence, guide snippet, description,
taking it off the site), and a fallback picture panel on organiser and
venue pages.

It shows everything not left out (the site is the whole picture; the guide
is the edited selection), only what is still to come, and highlights
always, whatever the tick. Filters are a GET form, so every view is a link
and works without JavaScript; the tick submits itself when it can.

## Pages (providers)

- `/account` — the business's listings and where each stands
- `/account/{venues,events,tours}/new`, `…/[slug]` — add and edit
- `/account/team` — colleagues, and inviting more
- `/account/password` — set a new one (staff use it too)

## Highlights

A highlight gets a full page in the guide (the extended listing and a large
image, exported separately for its own InDesign template) and leads the
public listings. Set it on the event or tour page in the admin.

## Pages (admin, staff)

- `/admin/review` — providers' new listings and changes, to approve or turn down
- `/admin/people` — invite providers and staff, businesses, switch accounts off

- `/admin/whats-on` — every event, filter by month and status, include or leave out
- `/admin/whats-on/[slug]` — details, venue, our copy, source freshness
- `/admin/venues` — places hosting events (or every listing), include or leave out; filter by tag
- Venue tags, on each venue's admin page: **Visitor guide featured** (shown on
  the site: the edition of the printed guide it was last in) and **Client**
  (admin only, with a note). `pnpm tag:venues --file names.txt
  (--recommended "Autumn 2026" | --client) [--apply]` tags from a list of
  names and reports what it cannot match. Client lists hold contacts and
  billing: keep them out of the repository.
- **New**: a venue first listed in the last six months (first published on
  jersey.com, or added by us) is marked NEW on its page and in print, and
  `/venues?new=1` lists them newest first. The import keeps
  `places.first_listed_at` to the earliest Visit Jersey publish date.
- **On the Visitor Map**: `visitor_map` on places and providers, the Map
  edition booked; shown on venue and tour pages, set on the venue's admin page.
- **Print space**: `listing_size` on the grid of eight (a page,
  three-quarters, a half, a quarter, a box), earned by the edition's
  booking; `space_by_edition` keeps each edition's.
- `/admin/venues/[slug]` — contact, months open, rates, facilities, events held there
- `/admin/tours` — tours and experiences: dated ones by default, on-demand behind a tick; genre and provider
- `/admin/tours/providers` — provider codes for the guide's key
- `/admin/guide` — the selection for an edition's dates (Spring, Summer,
  Autumn, Winter presets; Draft lays out everything eligible), set as the
  2026 editions print it, with the InDesign exports
- `/admin/map` — event venues, green for those in the guide

## Unique first: events and tours

Providers list everything the same way, so the dates decide what kind of
thing a listing is (`lib/domain/occurrence.ts`):

| Kind | Looks like | Events | Tours |
|---|---|---|---|
| One-off | 1–3 dates, or a run of up to a week | dated listings | dated listings |
| Specific dates | a handful of irregular dates (tide walks) | dated listings | dated listings |
| Regular | a weekly rhythm (parkrun), or the same few weekdays filled week after week (a castle's costumed guide every Tuesday and Thursday of half-term) | "On all season" block | on demand, by genre |
| Ongoing | most days for three weeks or more; every day for over a week in the daytime (a half-term trail); for a tour, a week of daily dates | "On all season" block | on demand, by genre |

What's On and Tours list the unique kinds by default, with ticks to show
regular and ongoing ones. A person can change a listing's kind and a
tour's genre; both are then locked against the next import.

Tour genres (On foot, Active, On the water, Motorised, Foodie, Classes &
crafts) are suggested from each listing's title first and its tags second.
Providers get the short codes the guide's key prints. Codes are ours:
`pnpm seed:provider-codes` fills empty ones from the autumn 2026 key
(`data/provider-codes-2026-3.json`), matching by website then name, and
`/admin/tours/providers` edits them.

## Into InDesign

The guide's What's On pages are already built by InDesign Data Merge
(`whatson_merge_events_*.indd`). `/admin/guide` exports the selection as that
merge source: one row per event, the fields in printed order.

| Column | Example |
|---|---|
| Dates | `1 SEP UNTIL 29 OCT`, `1 - 5 SEP`, `1 SEP & 15 SEP`, `4 SEP, 2 OCT, 6 NOV` |
| Times | `10:00-16:00`, `15:00, 19:30` |
| Title, Copy | our copy if written, otherwise the listing's summary |
| Price | `£11.45 - £24.50`, `Free entry` |
| Venue, Address | `Elizabeth Castle`, `St Aubin's Bay, St. Helier` |
| Contact | phone, or the email when there is no phone |
| Website | `JERSEYHERITAGE.ORG` |

The rules are in `lib/domain/house-style.ts`, each tested against an entry
from the printed autumn 2026 edition. Dates outside the edition are dropped
before formatting. Where the computed dates, times or price are wrong for
print, the event page takes an override, and the preview beside it shows
the entry as it will print.

The files are UTF-16 with a byte-order mark: from UTF-8, InDesign garbles
every curly apostrophe and accent. The venues export carries section, area,
label (`CASUAL`, `SPANISH`), listing size and copy, set on each venue page.

The proof page lays the pages out as the 2026 editions print them: 230 ×
165mm spreads, coloured tabs and folios, events six to a page (two with
pictures across the top, four listings under them), walks and tours poured
into ruled columns after the providers' key. Picture slots go to events
with a photograph of their own, not a community event unless nothing else
on the page has one. Each frame measures itself and prints the fullest
whole-sentence copy that fits (ours, then the guide snippet, whole or its
first sentence), dropping the phone line before the copy; copy that trails
off is never printed. Print it to PDF from the browser. The What's On
export gives each row its frame (picture or listing), in page order.

"Events layout" on the proof page switches to a grid of six or eight equal
boxes (`?grid=grid6` or `grid8`, the export takes the same): listings
without pictures, and on each page one box filled by a picture, in the same
row as its listing. The picture is the one staff ticked "Use its picture in
the guide grid" on the event's admin page, else the first with a printable
photograph of its own, a community event last. A page with nothing to
picture takes another listing. In the export, the picture box is a row of
its own (frame `image`) with the image URL and its listing's title.

On either grid, walks and tours go on the grid of eight too, after the
providers' key: seven tours and a picture a page, chosen the same way (the
tick is on the tour's admin page). Dated tours come first, then on-demand
ones from a new page, each page with a marker tab under the section's
("On these dates", "On demand") in place of the section headings. Each box
gives the dates (or, on demand, the genre), the title, the fullest
whole-sentence copy that fits, and the provider's code with the duration;
the provider's name is in the key, and each page's footer repeats the
symbol with "Locate guide on index page" and the key's page number. The
tours export gains Frame and Image URL columns. The nightly picture check
looks at tour pictures as well as event ones.

The printed guide is for visitors, so it leaves out what is not aimed at
them, by Visit Jersey's labels or the event's own words: Professional &
training (courses for nurses and carers, careers, employment law,
start-ups) and Business & networking always; Health & wellbeing (classes,
care, support, parenting) unless also outdoors, sport, food and drink,
music, arts, heritage, a festival or a market. The proof page lists what it left out; setting an event's kinds by
hand on its page decides it instead. Listings print up to two of the
website's category icons (a tour, its genre's), and each page's key of the
icons it uses runs down the 3.9mm edge column under the tabs, 4mm clear of
the grid; the exports carry them in an Icons column.

Venue pages show the venue's Google rating and up to three reviews
(`GOOGLE_MAPS_API_KEY`, Places API (New); without the key, no panel). Each
venue is matched to its Google place by name and distance, a batch of 150 a
night (`--only google`), unmatched ones retried monthly; staff can set,
clear or re-match it on the venue's admin page, which locks it. Google's
terms allow keeping only the place ID, so the rating and reviews are
fetched live from Google, and only when the panel scrolls into view;
robots.txt keeps crawlers off the endpoint.

Every provider has a key code: the nightly import gives one from the
initials of its name to any provider without (`--only codes`), and the
guide does the same in the meantime. Staff can change codes on the
providers page; a code once set is kept. Providers merged by staff keep the other
names as aliases, and the Visit Jersey import finds the provider that
stayed by any of them, so a merged provider is not created again.

## Not built yet

- Editions: a dated, signed-off snapshot of the selection.
- factoryOS link (`factoryos_contact_id`) and UPRNs. Clients are tagged by hand or from a list for now.
- Emailing review outcomes on providers' listings.
- Images on providers' listings: they need somewhere to upload to.

## Checks

```bash
pnpm check    # typecheck + tests
pnpm build
```

## For agents and AI search

The public site is built to be read by programs as well as people (what
ora.ai and similar agent-readiness checks look for). All of it is
read-only and needs no key.

| Address | What |
|---|---|
| `/robots.txt` | every crawler welcome on the public site, the AI ones by name; Content Signals; the sitemap |
| `/sitemap.xml` | every section, event, tour, venue and organiser page |
| `/llms.txt`, `/llms-full.txt` | the site described for language models; every listing in one Markdown file |
| any page + `.md`, or `Accept: text/markdown` | that page as Markdown (`lib/agents/markdown.ts`); HTML pages say so in a `Link` header |
| `/api/v1/events`, `/events/{slug}`, `/tours`, `/tours/{slug}`, `/venues` | JSON, open to any origin |
| `/openapi.json`, `/.well-known/api-catalog` | the API described (OpenAPI 3.1) and catalogued (RFC 9727) |
| `/mcp`, `/.well-known/mcp/server-card.json` | an MCP server over streamable HTTP: `search_events`, `get_event`, `search_tours`, `get_tour`, `list_venues` |

Every page carries schema.org data (`lib/agents/schema-org.ts`): Event,
TouristTrip, Place, Organization and WebSite with a search action,
breadcrumbs, and item lists. The API, the MCP tools, the Markdown and the
JSON-LD all describe a listing from the same fields (`lib/agents/data.ts`).
