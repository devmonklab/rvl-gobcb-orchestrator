// Regenerates src/app/sandbox/seed.json and the venue maps from the admin prototype's seed, so both
// prototypes show the same data. Page content and images come from the live portal instead
// (see fetch-live-assets.mjs). Run after changing the admin seed (the admin prototype needs npm install):
//   node sandbox-tools/export-seed.mjs
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const admin = resolve(root, '../rvl-gobcb-admin-portal');
const { build } = createRequire(join(root, 'package.json'))('esbuild');
const dir = mkdtempSync(join(tmpdir(), 'gobcb-seed-'));
const at = (file) => JSON.stringify(join(admin, 'src/app/sandbox', file));
writeFileSync(join(dir, 'entry.ts'), `export { bootSandbox } from ${at('bootstrap')}; export { db } from ${at('db')};`);
await build({ entryPoints: [join(dir, 'entry.ts')], outfile: join(dir, 'seed.cjs'), bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { bootSandbox, db } = createRequire(import.meta.url)(join(dir, 'seed.cjs'));
bootSandbox();
const rows = (name) => db.table(name).rows;
const pick = (row, keys) => Object.fromEntries(keys.split(' ').map((key) => [key, row[key]]));

mkdirSync(join(root, 'src/assets/sandbox'), { recursive: true });
const venues = rows('venues').map((venue) => {
  const svgFile = `assets/sandbox/venue-${venue.id}.svg`;
  writeFileSync(join(root, 'src', svgFile), venue.svgText);
  return { ...pick(venue, 'id name location'), svgFile };
});

// The admin seed points the Test matches at a team id that does not exist, so name both sides here.
const teams = (segment) => {
  const [team1, team2] = segment.name.split(' · ').find((part) => part.includes(' vs ')).split(' vs ');
  // Bangladesh has its real crest in the portal; the other sides keep the admin's placeholders.
  const logo = (name, team) => (name === 'Bangladesh' ? 'assets/icons/footer/bcb-logo.png' : (team?.logo ?? ''));
  return { team1, team2, team1Logo: logo(team1, segment.team1), team2Logo: logo(team2, segment.team2) };
};
const events = rows('events').filter((event) => event.isPublished).map((event) => ({
  ...pick(event, 'id eventId programId venueId name startDateTime endDateTime eventCoverImage'),
  // Event 3 is "two days from now" in the admin seed; keep it relative.
  ...(event.id === 3 ? { startDateTime: null, endDateTime: null, startsInHours: 48 } : {}),
  segments: event.segments.map((segment) => ({ ...pick(segment, 'id name segmentType bannerImage'), ...teams(segment) })),
  // A few levels are unpriced (0) in the admin seed; they are not put on sale here.
  prices: Object.fromEntries(rows('eventVenueDetails').filter((d) => d.eventId === event.eventId && d.pricePerSeat > 0).map((d) => [d.blockLevelId, d.pricePerSeat])),
}));

// Seats the admin's sales and holds have taken, per "eventId|levelId".
const taken = {};
const take = (eventId, levelId, seat) => {
  const entry = (taken[`${eventId}|${levelId}`] ??= { count: 0, seats: [] });
  entry.count++;
  if (seat) entry.seats.push(seat);
};
// The demo buyer's own orders are loaded into the portal's state (see `demo` below), so they are not counted twice.
const demoUser = rows('portalUsers')[0];
const demoOrderIds = new Set(rows('userBookingOrders').filter((o) => o.userId === demoUser.userId).map((o) => o.id));
for (const ticket of rows('tickets').filter((t) => !demoOrderIds.has(t.orderId))) take(ticket.eventId, ticket.levelId, ticket.seatNo);
for (const hold of rows('seatReservations').filter((r) => r.action === 'Reserved')) {
  for (const seat of [hold.availableSeats ?? []].flat()) take(hold.eventId, hold.blockLevelId, seat);
}

// Where the admin's numbering stopped, so new portal orders and tickets carry on from there.
const lastNumber = (values) => Math.max(0, ...values.map((value) => Number(value.split('-').pop())));
const seq = {
  order: Object.fromEntries(rows('programs').map((p) => [p.id, lastNumber(rows('userBookingOrders').filter((o) => o.programId === p.id).map((o) => o.orderNumber))])),
  ticket: Object.fromEntries(events.map((e) => [e.id, lastNumber(rows('tickets').filter((t) => t.eventId === e.eventId).map((t) => t.ticketNumber))])),
};

// The demo buyer's account, orders (in the portal's own order shape), tickets and support issues.
const local = (value) => { const d = new Date(value); const p = (n) => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
let nextId = 0;
const demoOrders = rows('userBookingOrders').filter((o) => demoOrderIds.has(o.id)).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).map((o) => {
  const level = rows('blockLevels').find((l) => l.id === o.blockLevelId);
  const tickets = rows('tickets').filter((t) => t.orderId === o.id);
  return {
    id: ++nextId, publicId: o.publicId, orderNumber: o.orderNumber, userId: o.userId, eventNumericId: events.find((e) => e.eventId === o.eventId).id, programId: o.programId,
    galleryId: level.venueGalleryId, blockId: level.galleryBlockId, levelId: level.id, numberOfSeats: o.quantity, pricePerSeat: o.unitPrice,
    seats: tickets.map((t) => t.seatNo).filter(Boolean), promoCode: '', discount: o.discountAmount, promoDiscount: 0, platformCharge: o.serviceChargeAmount, vat: o.vatAmount,
    totalCharge: o.payableAmount, status: o.status, paymentInfo: o.paymentInfo, createdAt: local(o.createdAt), requestedAt: null,
    tickets: tickets.map((t) => ({ id: ++nextId, ticketNumber: t.ticketNumber, ticketHolderName: '', ticketHolderIdentification: '', seat: t.seatNo })),
  };
});
// The first ticket of an order is held by the buyer, as the portal does when an order is placed.
for (const order of demoOrders) if (order.tickets[0]) Object.assign(order.tickets[0], { ticketHolderName: demoUser.name, ticketHolderIdentification: demoUser.phone });
const demoIssues = rows('userIssues').filter((i) => i.userId === demoUser.userId).map((i) => {
  const order = demoOrders.find((o) => o.orderNumber === i.orderNumber);
  return { id: ++nextId, issueNumber: i.issueNumber, orderNumber: i.orderNumber, orderDate: order.createdAt, publicOrderId: order.publicId, description: i.description, feedback: i.feedback || null,
    status: i.status === 'Resolved' ? 'Resolved' : 'Pending', createdAt: local(i.createdAt), createdBy: demoUser.userId, updatedAt: local(i.updatedAt), updatedBy: null, resolvedAt: null, resolvedBy: null, isDeleted: false, isActive: true, _adminId: i.id };
});
const demoMessages = demoIssues.flatMap((issue) => rows('userIssueMessages').filter((m) => m.issueId === issue._adminId).map((m) => ({
  id: ++nextId, userIssueId: issue.id, isRead: true, isDeleted: false, createdAt: local(m.createdAt), senderType: m.senderRole === 'Customer' ? 'USER' : 'ADMIN',
  senderId: m.senderRole === 'Customer' ? demoUser.userId : 'sandbox-admin', senderName: m.senderName, message: m.message,
})));
for (const issue of demoIssues) delete issue._adminId;
const demo = { user: pick(demoUser, 'userId name phone email password address dob verificationType verificationId'), orders: demoOrders, issues: demoIssues, messages: demoMessages, lastId: nextId };

const live = JSON.parse(readFileSync(join(root, 'sandbox-tools/live-content.json'), 'utf8'));
const seed = {
  demo,
  programs: rows('programs').map((p) => pick(p, 'id name shortName logo startDateTime endDateTime')),
  settings: Object.fromEntries(rows('programSettings').map((s) => [s.programId, pick(s, 'vat isVatPercentage serviceCharge isServiceChargePercentage isVatInclusive allowableMaximumSeatPerOrder allowableMaximumOrderPerUser ticketAvailableFromHour ticketNumberPrefix')])),
  venues,
  galleries: rows('venueGalleries').map((g) => pick(g, 'id venueId name svgKey isSeatMapped')),
  blocks: rows('galleryBlocks').map((b) => pick(b, 'id venueGalleryId name svgKey isSeatMapped')),
  levels: rows('blockLevels').map((l) => pick(l, 'id venueGalleryId galleryBlockId name svgKey isSeatMapped hasSeats seats seatingCapacity')),
  gates: rows('entryGates').map((g) => pick(g, 'blockLevelId name')),
  events,
  taken,
  seq,
  // updatedAt is the export run's clock; dropping it keeps seed.json stable between runs.
  promoCodes: rows('promoCodes').map(({ updatedAt, venueEventGalleryNames, ...row }) => row),
  discounts: rows('discounts').map(({ updatedAt, venueEventGalleryNames, ...row }) => row),
  landingPageImages: [
    ...live.landingPageImages,
    ...rows('landingPageImages').filter((i) => i.isPublished && i.type === 'Notice').map(({ updatedAt, ...row }) => row),
  ],
  // No uploaded logos, so the portal shows its bundled ones, as the live site does.
  headerFooter: live.headerFooter,
  ticketPricing: rows('ticketPricing').map(({ updatedAt, ...row }) => row),
  generalNotices: rows('generalNotices').filter((n) => n.isPublished).map(({ updatedAt, ...row }) => row),
};
mkdirSync(join(root, 'src/app/sandbox'), { recursive: true });
writeFileSync(join(root, 'src/app/sandbox/seed.json'), JSON.stringify(seed, null, 1) + '\n');
rmSync(dir, { recursive: true, force: true });
console.log(`seed.json: ${events.length} events, ${venues.length} venues, ${Object.keys(taken).length} levels with sales`);
