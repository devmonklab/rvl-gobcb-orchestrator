// Regenerates js/seed.js from the admin prototype's sandbox seed, so this app shows the same programs,
// events, venues, galleries, prices, charges and promos as the other prototypes. Run after changing
// that seed (it needs the admin prototype's npm install):   node tools/export-seed.mjs
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const admin = resolve(process.argv[2] ?? join(root, '..', 'rvl-gobcb-admin-portal'));

const { build } = createRequire(join(admin, 'package.json'))('esbuild');
const dir = mkdtempSync(join(tmpdir(), 'gobcb-user-app-seed-'));
const at = (file) => JSON.stringify(join(admin, 'src/app/sandbox', file));
writeFileSync(join(dir, 'entry.ts'), `export { bootSandbox } from ${at('bootstrap')}; export { db } from ${at('db')};`);
await build({ entryPoints: [join(dir, 'entry.ts')], outfile: join(dir, 'seed.cjs'), bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { bootSandbox, db } = createRequire(import.meta.url)(join(dir, 'seed.cjs'));
bootSandbox();
const T = (name) => db.table(name).rows;
const pick = (row, keys) => Object.fromEntries(keys.split(' ').map((key) => [key, row[key]]));

// The admin seed starts this event "now + 2 days" (events.ts), so its dates are stored relative.
const RELATIVE_HOURS = { 3: [48, 56] };
const minutes = (a, b) => Math.round((new Date(b) - new Date(a)) / 60000);

const settings = Object.fromEntries(T('programSettings').map((s) => [s.programId, pick(s, 'vat isVatPercentage serviceCharge isServiceChargePercentage isVatInclusive allowableMaximumSeatPerOrder allowableMaximumOrderPerUser limitedAvailabilityThreshold ticketNumberPrefix')]));
const venues = Object.fromEntries(T('venues').map((v) => [v.id, { name: v.name, district: v.location.split(',').pop().trim(), svg: v.svgText }]));

const sold = {};
for (const ticket of T('tickets')) {
  if (ticket.status === 'Cancelled') continue;
  const key = `${ticket.eventId}|${ticket.levelId}`;
  sold[key] = (sold[key] ?? 0) + 1;
}

// Seats the admin's sales and holds have taken, per "eventId|levelId".
const takenSeats = {};
const take = (eventId, levelId, seat) => { if (seat) (takenSeats[`${eventId}|${levelId}`] ??= new Set()).add(seat); };
for (const ticket of T('tickets')) if (ticket.status !== 'Cancelled') take(ticket.eventId, ticket.levelId, ticket.seatNo);
for (const hold of T('seatReservations').filter((r) => r.action === 'Reserved')) for (const seat of [hold.availableSeats ?? []].flat()) take(hold.eventId, hold.blockLevelId, seat);

/** The 32 seats the picker shows for a level: real labels, starting a few seats before the first free one. */
function seatWindow(event, level, detail) {
  if (!detail.hasSeats || !level.seats) return [];
  const taken = takenSeats[`${event.eventId}|${level.id}`] ?? new Set();
  const seats = level.seats.split(',');
  const start = Math.max(0, seats.findIndex((seat) => !taken.has(seat)) - 6);
  return seats.slice(start, start + 32).map((seat) => [seat, taken.has(seat) ? 1 : 0]);
}

const teamLogo = (programId, name) => T('teams').find((t) => t.programId === programId && t.name === name)?.logo ?? '';

const events = T('events').filter((e) => e.isPublished).map((event) => {
  const rel = RELATIVE_HOURS[event.id];
  const details = T('eventVenueDetails').filter((d) => d.eventId === event.eventId && d.pricePerSeat > 0);
  const priced = new Map(details.map((d) => [d.blockLevelId, d]));
  const galleries = T('venueGalleries').filter((g) => g.venueId === event.venueId).map((g) => ({
    id: g.id, name: g.name, svgKey: g.svgKey,
    blocks: T('galleryBlocks').filter((b) => b.venueGalleryId === g.id).map((b) => ({
      id: b.id, name: b.name, svgKey: b.svgKey,
      levels: T('blockLevels').filter((l) => l.galleryBlockId === b.id && priced.has(l.id)).map((l) => {
        const detail = priced.get(l.id);
        return { id: l.id, name: l.name, svgKey: l.svgKey, price: detail.pricePerSeat, seats: seatWindow(event, l, detail), left: Math.max(0, detail.seatingCapacity - (sold[`${event.eventId}|${l.id}`] ?? 0)) };
      }),
    })).filter((b) => b.levels.length),
  })).filter((g) => g.blocks.length);
  const all = galleries.flatMap((g) => g.blocks.flatMap((b) => b.levels));
  const left = all.reduce((sum, l) => sum + l.left, 0);
  const segments = event.segments.map((s) => {
    const [team1, team2] = s.segmentType === 'Sport' ? s.name.split(' · ').find((part) => part.includes(' vs ')).split(' vs ') : [];
    return { name: s.name, type: s.segmentType, team1, team2, team1Logo: team1 ? teamLogo(event.programId, team1) : '', team2Logo: team2 ? teamLogo(event.programId, team2) : '', start: rel ? null : s.startDateTime, end: rel ? null : s.endDateTime };
  });
  return {
    id: event.id, programId: event.programId, venueId: event.venueId, name: event.name,
    start: rel ? null : event.startDateTime, end: rel ? null : event.endDateTime,
    ...(rel ? { startsInHours: rel[0], endsInHours: rel[1] } : {}),
    duration: rel ? (rel[1] - rel[0]) * 60 : minutes(event.startDateTime, event.endDateTime),
    price: Math.min(...all.map((l) => l.price)),
    availability: left === 0 ? 'soldOut' : left < settings[event.programId].limitedAvailabilityThreshold ? 'limited' : 'available',
    segments, galleries,
  };
});

const offer = ({ updatedAt, venueEventGalleryNames, ...row }) => row;
const lastNumber = (values) => Math.max(0, ...values.map((value) => Number(value.split('-').pop())));
const stripTags = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
// Page images are the live portal's, which the user portal prototype already carries; paths point there.
const portal = resolve(root, '..', 'rvl-gobcb-user-portal');
const live = JSON.parse(readFileSync(join(portal, 'sandbox-tools/live-content.json'), 'utf8')).landingPageImages.filter((i) => i.isPublished && i.imageUrl);
const images = (type) => live.filter((i) => i.type === type).sort((a, b) => a.displayOrder - b.displayOrder).map((i) => {
  if (!existsSync(join(portal, 'src', i.imageUrl))) throw new Error(`missing ${i.imageUrl}; run the user portal's fetch-live-assets`);
  return { title: i.title ?? '', src: `../rvl-gobcb-user-portal/src/${i.imageUrl}` };
});
const media = {
  banners: images('Banner'), graffiti: images('Graffiti'), sponsors: images('Sponsor'),
  galleryPage: [images('Gallery_Page_Segment_1'), images('Gallery_Page_Segment_2')].filter((g) => g.length).map((g) => ({ title: g[0].title, images: g.map((i) => i.src) })),
};
// The demo buyer (the account both end-user prototypes sign in as) and her/his orders, tickets and issue.
const demoUser = T('portalUsers')[0];
const levelNames = (levelId) => {
  const level = T('blockLevels').find((l) => l.id === levelId);
  return { gallery: T('venueGalleries').find((g) => g.id === level.venueGalleryId).name, block: T('galleryBlocks').find((b) => b.id === level.galleryBlockId).name, level: level.name };
};
const demo = {
  user: pick(demoUser, 'userId name phone email password address dob verificationType verificationId'),
  orders: T('userBookingOrders').filter((o) => o.userId === demoUser.userId).map((o) => {
    const payment = JSON.parse(o.paymentInfo || '{}').data ?? {};
    return {
      eventId: T('events').find((e) => e.eventId === o.eventId).id, orderNumber: o.orderNumber, status: o.status, createdAt: o.createdAt,
      ...levelNames(o.blockLevelId), unitPrice: o.unitPrice, quantity: o.quantity, gross: o.grossAmount, discount: o.discountAmount,
      serviceCharge: o.serviceChargeAmount, vat: o.vatAmount, payable: o.payableAmount, method: payment.payment_method ?? '', txn: payment.unique_txn_id ?? '',
      tickets: T('tickets').filter((t) => t.orderId === o.id).map((t) => [t.ticketNumber, t.seatNo]),
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  issues: T('userIssues').filter((i) => i.userId === demoUser.userId).map((i) => ({
    issueNumber: i.issueNumber, orderNumber: i.orderNumber, status: i.status === 'Resolved' ? 'Resolved' : 'Pending', createdAt: i.createdAt, updatedAt: i.updatedAt,
    messages: T('userIssueMessages').filter((m) => m.issueId === i.id).map((m) => ({ me: m.senderRole === 'Customer', name: m.senderName, text: m.message, time: m.createdAt })),
  })),
};
const seed = {
  demo,
  programs: T('programs').map((p) => ({ ...pick(p, 'id name shortName'), prefix: settings[p.id].ticketNumberPrefix })),
  settings,
  venues,
  events,
  pricing: T('ticketPricing').filter((p) => p.isPublished).map((p) => ({ programId: p.programId, eventName: p.programName, venueName: p.venueName, rows: p.attributes.map((a) => [a.attributeName, a.attributePrice]) })),
  promoCodes: T('promoCodes').map(offer),
  discounts: T('discounts').map(offer),
  notices: T('generalNotices').filter((n) => n.isPublished).map((n) => ({ programId: n.programId, text: stripTags(n.description), startDateTime: n.startDateTime, endDateTime: n.endDateTime })),
  media,
  advert: T('landingPageImages').find((i) => i.type === 'Advertisement' && i.isPublished)?.imageUrl ?? '',
  seq: {
    issue: Math.max(0, ...T('userIssues').map((i) => i.id)),
    order: Object.fromEntries(T('programs').map((p) => [p.id, lastNumber(T('userBookingOrders').filter((o) => o.programId === p.id).map((o) => o.orderNumber))])),
    ticket: Object.fromEntries(events.map((e) => [e.id, lastNumber(T('tickets').filter((t) => t.eventId === T('events').find((x) => x.id === e.id).eventId).map((t) => t.ticketNumber))])),
  },
};
writeFileSync(join(root, 'js/seed.js'), `// generated by tools/export-seed.mjs from prototypes/rvl-gobcb-admin-portal — do not edit\nconst SEED = ${JSON.stringify(seed)};\n`);
rmSync(dir, { recursive: true, force: true });
console.log(`${events.length} events, ${Object.keys(venues).length} venues → js/seed.js`);
