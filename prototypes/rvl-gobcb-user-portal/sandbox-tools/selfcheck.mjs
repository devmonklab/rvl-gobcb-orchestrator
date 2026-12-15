// Drives the fake server through every journey in Node: node sandbox-tools/selfcheck.mjs
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = mkdtempSync(join(tmpdir(), 'gobcb-check-'));
const at = (file) => JSON.stringify(join(root, 'src/app/sandbox', file));
writeFileSync(join(dir, 'entry.ts'), `export * from ${at('api')}; export * from ${at('db')}; export * from ${at('zip')};`);
await build({ entryPoints: [join(dir, 'entry.ts')], outfile: join(dir, 'out.mjs'), bundle: true, platform: 'node', format: 'esm', logLevel: 'error' });

const memory = new Map();
globalThis.localStorage = { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) };
const s = await import(`file://${join(dir, 'out.mjs').replaceAll('\\', '/')}`);
rmSync(dir, { recursive: true, force: true });

const call = (method, url, body) => {
  const u = new URL(url, 'http://x');
  return s.handle(method, u.pathname, u.searchParams, body);
};
const ok = (method, url, body) => {
  const reply = call(method, url, body);
  assert.equal(reply.status, 200, `${method} ${url} -> ${reply.status} ${JSON.stringify(reply.body)}`);
  return reply.body ?? reply.file;
};
const login = (userId) => { const state = s.load(); state.session = userId; s.save(state); };

// Public content
const events = ok('GET', '/event/api/v1/events/list?programId=0&numberOfEvents=8');
assert.deepEqual(events.map((e) => e.availabilityStatus), ['Available', 'Available']);
for (const url of ['/event/api/v1/events/programs', '/event/api/v1/ticket-pricing/list', '/event/api/v1/ticket-pricing/program-pricing?programId=1',
  '/admin/api/v1/general-notice/public', '/admin/api/v1/landing-page-image/public', '/event/api/v1/landing-page-image/public',
  '/event/api/v1/header-footer', '/admin/api/v1/gallery']) ok('GET', url);
assert.equal(call('GET', '/nope').status, 501);
assert.ok(ok('GET', '/event/api/v1/ticket-pricing/program-pricing').every((p) => p.events.length), 'pricing is a list of programs');
for (const i of ok('GET', '/event/api/v1/landing-page-image/public')) {
  for (const url of [i.imageUrl, i.thumbnailUrl]) if (url?.startsWith('assets/')) assert.ok(existsSync(new URL(`../src/${url}`, import.meta.url)), `missing ${url}`);
}
assert.equal(call('GET', '/booking/api/v1/user-booking-order/list').status, 401);

// Registration with OTP
const who = { name: 'Test Buyer', email: 'buyer@example.com', phone: '+8801900000001' };
ok('POST', '/user/register-cached', who);
assert.equal(call('POST', '/otp/verify-otp', { type: 'email', destination: who.email, otp: '000000' }).status, 400);
const { user_id } = ok('POST', '/otp/verify-otp', { type: 'email', destination: who.email, otp: s.OTP });
ok('POST', '/otp/verify-otp', { type: 'sms', destination: who.phone, otp: s.OTP });
ok('POST', '/user/register', { user_id, password: 'Secret@123' });
assert.equal(call('POST', '/user/register-cached', who).status, 400, 'duplicate phone');
ok('POST', '/otp/password-reset', { phone: who.phone, otp: s.OTP, password: 'Secret@456' });
login(user_id);
assert.equal(ok('GET', '/user/my-profile').user_data.isProfileCompleted, 'false');
ok('PUT', '/user/my-profile', { verification_type: 'NID', verification_id: '1234567890', address: 'Dhaka', dob: '1990-01-01' });

// Buy with a promo code, at the price the seat page shows
const bpl = events.find((e) => e.programId === 2);
const venue = ok('GET', `/event/api/v1/events/venue-details/${bpl.eventId}`);
const gallery = venue.venue.venueGalleries[0];
const block = gallery.galleryBlocks[0];
const level = block.blockLevels[0];
const promo = ok('POST', '/booking/api/v1/user-booking-order/apply-promo-code', { promoCode: 'BPL30', programId: 2, eventId: bpl.eventId, galleryId: gallery.id });
assert.equal(promo.discountValue, 30);
assert.equal(call('POST', '/booking/api/v1/user-booking-order/apply-promo-code', { promoCode: 'BDSL10', programId: 2, eventId: bpl.eventId, galleryId: gallery.id }).status, 400);
const purchase = { eventId: bpl.eventId, levelId: level.id, numberOfSeats: 2, promoCode: 'BPL30', bookedUserDetails: [] };
assert.equal(call('POST', '/booking/api/v1/user-booking-order', { ...purchase, numberOfSeats: 5 }).status, 400);
const { checkoutUrl } = ok('POST', '/booking/api/v1/user-booking-order', purchase);
const id = new URL(checkoutUrl, 'http://x').searchParams.get('order');
let order = s.load().orders.find((o) => o.publicId === id);
const sub = level.pricePerSeat * 2;
const net = sub - sub * 0.15 - sub * 0.3; // Early Bird 15% + BPL30, both on the base price
assert.equal(order.totalCharge, s.round2(net * 1.05 * 1.15));

// Pay, request, download
assert.equal(call('PATCH', `/ticketing/api/v1/booking-order-ticket/generate-request/${id}`).status, 400, 'unpaid');
s.markPaid(order);
s.save(s.load());
const paid = ok('GET', `/ticketing/api/v1/booking-order-ticket/details?publicId=${id}`);
assert.equal(paid.status, 'Paid');
// The ticket worker: only gateway payments (paidAt) queue themselves, then finish 8s later.
{
  const kept = [...memory]; // settle saves what it changes
  const state = { requestAnytime: true, orders: [{ status: 'Paid', paidAt: 'x', eventNumericId: 1 }, { status: 'Paid', eventNumericId: 1 }] };
  s.settle(state);
  assert.deepEqual(state.orders.map((o) => o.status), ['Requested', 'Paid']);
  state.orders[0].requestedAt = new Date(Date.now() - 9000).toISOString();
  s.settle(state);
  assert.equal(state.orders[0].status, 'Generated');
  assert.equal(state.orders[0].oneIdSynced, false);
  const sso = { orders: [{ status: 'Requested', requestedAt: state.orders[0].requestedAt, oneIdUserId: 'ONEID-1' }] };
  s.settle(sso);
  assert.equal(sso.orders[0].oneIdSynced, true);
  kept.forEach(([key, value]) => memory.set(key, value));
}
assert.equal(paid.tickets.length, 2);
assert.ok(new Date(paid.eventDetails.ticketAvailabilityStartDateTime) <= new Date());
ok('PATCH', '/ticketing/api/v1/booking-order-ticket', { id: paid.tickets[1].id, ticketHolderName: 'Friend', ticketHolderIdentification: '01900000002' });
assert.equal(ok('PATCH', `/ticketing/api/v1/booking-order-ticket/generate-request/${id}`).status, 'Requested');
s.load().orders.find((o) => o.publicId === id).requestedAt = s.iso(Date.now() - 60_000);
assert.equal(ok('GET', `/booking/api/v1/user-booking-order/check-generated-status?id=${id}`), true);
assert.equal(ok('GET', `/ticketing/api/v1/booking-order-ticket/download?ticketNumber=${paid.tickets[0].ticketNumber}`).kind, 'ticket');
ok('GET', `/ticketing/api/v1/booking-order-ticket/download-all/${id}`);
ok('GET', `/ticketing/api/v1/booking-order-ticket/download-invoice/${id}`);
assert.equal(ok('GET', '/booking/api/v1/user-booking-order/list?page=1&pageSize=10&sortOrder=Descending').totalCount, 1);

// Seats sold are gone for the next buyer
if (level.hasSeats) {
  const stock = ok('GET', `/booking/api/v1/capacity/level-user-portal-seats?eventId=${bpl.id}&galleryId=${gallery.id}&blockId=${block.id}&levelId=${level.id}`);
  for (const seat of order.seats) assert.ok(!stock.available.split(',').includes(seat));
}

// Support
assert.equal(call('GET', `/userissue/api/v1/user-issue/user-detail/${id}`).body.title, 'User issue not found');
const issue = ok('POST', '/userissue/api/v1/user-issue', { publicOrderId: id, programId: 2, description: 'Help' });
ok('POST', '/userissue/api/v1/user-issue-chat/send', { UserIssueId: issue.id, SenderType: 'USER', Message: 'Hi', SenderId: user_id, SenderName: who.name });
s.adminReply(issue.id);
assert.equal(ok('GET', `/userissue/api/v1/user-issue-chat/${issue.id}/messages`).totalCount, 2);
assert.equal(ok('GET', `/userissue/api/v1/user-issue/user/${user_id}`).length, 1);

// Another user cannot read this order
login('sandbox-user-demo');
assert.equal(call('GET', `/ticketing/api/v1/booking-order-ticket/details?publicId=${id}`).status, 404);
// The demo buyer starts with the orders the admin seed holds for that account.
assert.deepEqual(ok('GET', '/booking/api/v1/user-booking-order/list').items.map((o) => o.status).sort(), s.seed.demo.orders.map((o) => o.status).sort());

// Downloads are well-formed
const text = (bytes) => new TextDecoder('latin1').decode(bytes);
assert.match(text(s.jpegPdf(new Uint8Array([1, 2, 3]), 10, 10)), /^%PDF-1\.4[\s\S]*%%EOF\n$/);
assert.ok(text(s.zipFiles([{ name: 'a.pdf', bytes: new Uint8Array([1]) }])).startsWith('PK\x03\x04'));

console.log('selfcheck ok');
