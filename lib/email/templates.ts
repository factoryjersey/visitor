import type { SpaceBooking } from '@/lib/db/schema';
import { PLANS, SPACES, UPGRADE, gst } from '@/lib/domain/ratecard';
import { pounds } from '@/lib/domain/space-prices';
import { env } from '@/lib/env';
import type { Email } from './send';

/**
 * The emails, each as plain text and as simple HTML in visitor's colours.
 * Anything a person typed is escaped before it goes into the HTML.
 */

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const site = () => env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
export const oneLine = (s: string) => s.replace(/[\r\n]+/g, ' ');

/** The frame every email shares: the masthead, a white card holding `inner`, and under it the site's address (and `below`, already HTML). */
export function shell(inner: string, below = ''): string {
  return `<!doctype html><html><body style="margin:0;background:#f5f5f4;padding:24px 12px;font-family:Helvetica,Arial,sans-serif;color:#333333;font-size:15px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:8px;padding:32px">
<tr><td>
<p style="margin:0 0 4px;font-size:26px;font-weight:bold;color:#0f2a44;letter-spacing:-0.5px">Guide.je</p>
<p style="margin:0 0 28px;font-family:Georgia,serif;font-style:italic;font-size:13px;color:#777">Jersey’s What’s On Guide</p>
${inner}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;color:#999"><a href="${esc(site())}" style="color:#999">${esc(site().replace(/^https?:\/\//, ''))}</a></p>
${below}
</td></tr></table></body></html>`;
}

export const button = (b: { label: string; href: string }) =>
  `<p style="margin:24px 0"><a href="${esc(b.href)}" style="display:inline-block;background:#cd1316;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:4px">${esc(b.label)}</a></p>`;

/** Paragraphs in, an email out: the text as given, the HTML with a button for the link that matters, or for each. */
function compose(subject: string, paragraphs: string[], link?: { label: string; href: string } | { label: string; href: string }[], footnote?: string): Omit<Email, 'to'> {
  const links = link ? [link].flat() : [];
  const text = [...paragraphs, ...links.map((l) => `${l.label}: ${l.href}`), footnote, '—\nGuide.je, Jersey’s What’s On Guide\n' + site()]
    .filter(Boolean)
    .join('\n\n');
  const p = (t: string) => `<p style="margin:0 0 16px;line-height:1.55">${esc(t).replace(/\n/g, '<br>')}</p>`;
  const html = shell(
    `${paragraphs.map(p).join('\n')}
${links.map(button).join('\n')}
${footnote ? `<p style="margin:16px 0 0;font-size:13px;color:#777;line-height:1.5">${esc(footnote).replace(/\n/g, '<br>')}</p>` : ''}`,
  );
  return { subject: oneLine(subject), text, html };
}

/** The one email a new sign-up gets before any other: follow the link, or hear nothing more. */
export function subscribeConfirmEmail(input: { link: string }) {
  return compose(
    'Confirm your weekly What’s On email',
    [
      'Thank you for signing up to Guide.je’s weekly email: what’s on in Jersey in the coming week, every Thursday morning.',
      'Confirm it is you with the button below, and the next one is yours.',
    ],
    { label: 'Yes, send me the weekly email', href: input.link },
    'If you did not ask for this, ignore it: you will not hear from us again.',
  );
}

export function inviteEmail(input: { name: string | null; businessName: string | null; staff: boolean; link: string; reason?: string }) {
  const hello = input.name ? `Hello ${input.name.split(' ')[0]},` : 'Hello,';
  const what = input.staff
    ? 'You have been invited to help run Guide.je, Jersey’s What’s On Guide.'
    : `You have been invited to look after ${input.businessName ?? 'your business'}’s listings on Guide.je, Jersey’s What’s On Guide: keep your details right and add what you have coming up.`;
  return compose(
    input.staff ? 'Your invitation to Guide.je' : `Look after ${input.businessName ?? 'your listings'} on Guide.je`,
    [hello, ...(input.reason ? [input.reason] : []), what, 'Set up your account with the button below. You can sign in with Google or choose a password.'],
    { label: 'Set up my account', href: input.link },
    'The link works once, for 14 days. If you were not expecting this, you can ignore it.',
  );
}

export function claimReceivedEmail(input: { name: string; listingTitle: string | null }) {
  return compose(
    'We have your request',
    [
      `Hello ${input.name.split(' ')[0]},`,
      input.listingTitle
        ? `Thank you for claiming ${input.listingTitle} on Guide.je. We check every claim, usually within two working days, and will email you when it is done.`
        : 'Thank you for asking to list with Guide.je. We check every request, usually within two working days, and will email you when your account is ready.',
      'There is nothing more to do for now.',
    ],
  );
}

export function claimStaffEmail(input: { name: string; email: string; phone: string | null; businessName: string; relationship: string | null; message: string | null; listing: { kind: string; title: string } | null }) {
  const what = input.listing ? `claims the ${input.listing.kind} “${input.listing.title}”` : 'asks for an account to list with us';
  return {
    ...compose(
      input.listing ? `Claim: ${input.listing.title}` : `Account request: ${input.businessName}`,
      [
        `${input.name} (${input.businessName}${input.relationship ? `, ${input.relationship}` : ''}) ${what}.`,
        [`Email: ${input.email}`, input.phone && `Phone: ${input.phone}`].filter(Boolean).join('\n'),
        ...(input.message ? [`“${input.message}”`] : []),
      ],
      { label: 'Review claims', href: `${site()}/admin/claims` },
    ),
    replyTo: input.email,
  };
}

export function claimApprovedEmail(input: { name: string; businessName: string; listingTitle: string | null }) {
  return compose(
    input.listingTitle ? `${input.listingTitle} is now yours to look after` : 'Your request is approved',
    [
      `Hello ${input.name.split(' ')[0]},`,
      input.listingTitle
        ? `We have approved your claim: ${input.listingTitle} is now in ${input.businessName}’s listings. Changes you make are checked before they go live.`
        : `We have approved your request for ${input.businessName}.`,
    ],
    { label: 'Go to your listings', href: `${site()}/account` },
  );
}

export function claimRejectedEmail(input: { name: string; listingTitle: string | null }) {
  return compose(
    'About your request',
    [
      `Hello ${input.name.split(' ')[0]},`,
      input.listingTitle
        ? `Thank you for claiming ${input.listingTitle}. We were not able to confirm that it is yours, so we have not handed it over.`
        : 'Thank you for asking to list with Guide.je. We have not been able to set up an account from your request.',
      'If you think we have got this wrong, reply to this email and tell us a little more, for example a way we can check you run it.',
    ],
  );
}

/** An editorial proof, on the artwork deadline: the client's entry to sign off or change, by their own link. A reminder says so. */
export function proofEmail(input: { entries: { name: string; link: string }[]; edition: string; deadline: string; reminder?: boolean }) {
  const one = input.entries.length === 1 ? input.entries[0]! : null;
  const what = one ? one.name : `your ${input.entries.length} entries`;
  return compose(
    `${input.reminder ? 'Reminder: ' : ''}your ${input.edition} Visitor Guide proof${one ? `: ${one.name}` : `s: ${input.entries.length} entries`}`,
    [
      'Hello,',
      input.reminder
        ? `A reminder that we still need your sign-off for ${what} in the ${input.edition} edition of the Visitor Guide.`
        : one
          ? `Your entry for ${what} in the ${input.edition} edition of the Visitor Guide is ready for you to check.`
          : `You have ${input.entries.length} entries in the ${input.edition} edition of the Visitor Guide, ready for you to check.`,
      `${one ? 'The button below signs you in to your listing' : 'Each button below signs you in to one of them'}, no password needed. There you will find your entry exactly as it will print: change the words and the picture, and see as you type whether it still fits; then approve it, or send us your changes. Your online listing’s details are on the same page.`,
      'If you have an advert in this edition, you can send us its new artwork on the same page, let us know new artwork is on its way, or tell us to run the same as last time.',
      `Please reply by ${input.deadline}. If we have not heard by then, ${one ? 'it will print as it stands' : 'they will print as they stand'}.`,
    ],
    one ? { label: 'Open my listing', href: one.link } : input.entries.map((e) => ({ label: `Open ${e.name}`, href: e.link })),
    `${one ? 'The link is yours alone: no password needed. It works' : 'The links are yours alone: no password needed. They work'} until a week after the deadline.`,
  );
}

/** The sign-in link asked for at /check-your-listing. */
export function checkListingEmail(input: { names: string[]; link: string }) {
  const [first, ...rest] = input.names;
  const what = !first ? 'your listings' : rest.length ? `${first} and ${rest.length} other listing${rest.length === 1 ? '' : 's'}` : first;
  return compose(
    `Check your listing: ${what}`,
    [
      'Hello,',
      `Here is your link to sign in and check ${what} on Guide.je and in the Visitor Guide. No password needed.`,
      'Look over your picture, contact details, opening times and words. If something is wrong, change it there and send it to us: we check every change before it goes live.',
    ],
    { label: 'Check my listing', href: input.link },
    'The link works once, for about an hour. You can ask for another at any time. If you did not ask for this, ignore it: nothing changes.',
  );
}

/** To staff: a venue asking for more room in an edition, having seen its entry at that size. */
export function spaceRequestEmail(input: { venue: string; size: string; edition: string; email: string; note: string | null; link: string }) {
  return compose(
    `Space request: ${input.venue}, ${input.size} in ${input.edition}`,
    [
      `${input.venue} would like ${input.size} in the ${input.edition} edition of the guide.`,
      `Asked by ${input.email}.`,
      ...(input.note ? [`Their note: ${input.note}`] : []),
      'Reply to them with the price and to book it.',
    ],
    { label: 'Open the requests', href: input.link },
  );
}

/** What somebody asked to book, a line each. */
function bookingLines(b: SpaceBooking): string {
  const upgrade = b.upgradeSeasons ? `${UPGRADE.label}: ${b.upgradeSeasons} season${b.upgradeSeasons === 1 ? '' : 's'}` : null;
  return [`${SPACES[b.space].label} (${SPACES[b.space].size}): ${b.editions.join(', ')}`, upgrade, `${pounds(b.totalPence)} before GST, ${pounds(b.totalPence + gst(b.totalPence))} with it (${PLANS[b.plan].label.toLowerCase()})`].filter(Boolean).join('\n');
}

/** To staff: a booking from the rate card, and the proposal it raised or why it did not. */
export function bookingStaffEmail(b: SpaceBooking, admin: string) {
  return compose(
    `Guide booking: ${b.business}, ${SPACES[b.space].label.toLowerCase()} from ${b.editions[0]}`,
    [
      `${b.contactName} would like to book space for ${b.business}.`,
      bookingLines(b),
      `${b.email}${b.phone ? `, ${b.phone}` : ''}`,
      ...(b.note ? [`Their note: ${b.note}`] : []),
      b.contract ? `It is draft contract ${b.contract} in FactoryOS. Check it, then send it to be signed.` : `There is no contract yet. ${b.problem ?? ''}`.trim(),
    ],
    b.factoryosUrl ? { label: 'Open in FactoryOS', href: b.factoryosUrl } : { label: 'Open the bookings', href: admin },
  );
}

/** To whoever asked: what we have, and that nothing is confirmed until they sign. */
export function bookingReceivedEmail(b: SpaceBooking) {
  return compose(
    'We have your Visitor Guide booking request',
    [
      `Thank you, ${b.contactName}. This is what you asked for, for ${b.business}:`,
      bookingLines(b),
      'We will check the space is free and send you a proposal to sign. Nothing is booked or charged until you do.',
    ],
    undefined,
    'If this was not you, or something is wrong, reply to this email.',
  );
}
