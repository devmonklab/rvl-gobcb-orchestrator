// Regenerates js/seed.js from the admin prototype's sandbox seed, so both prototypes show the same
// programs, events, venues, checkers and tickets. Run after changing that seed (it needs the admin
// prototype's npm install):   node tools/export-seed.mjs
import { mkdtempSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const admin = resolve(process.argv[2] ?? join(root, '..', 'rvl-gobcb-admin-portal'));

// Bundle the admin sandbox the way the portal does and boot it: same seeds, same generated rows.
const { build } = createRequire(join(admin, 'package.json'))('esbuild');
const dir = mkdtempSync(join(tmpdir(), 'gobcb-checker-seed-'));
const at = (file) => JSON.stringify(join(admin, 'src/app/sandbox', file));
writeFileSync(join(dir, 'entry.ts'), `export { bootSandbox } from ${at('bootstrap')}; export { db } from ${at('db')};`);
await build({ entryPoints: [join(dir, 'entry.ts')], outfile: join(dir, 'seed.cjs'), bundle: true, platform: 'node', format: 'cjs', logLevel: 'error' });
const { bootSandbox, db } = createRequire(import.meta.url)(join(dir, 'seed.cjs'));
bootSandbox();
const T = (name) => db.table(name).rows;

const events = new Map(T('events').map((e) => [e.eventId, e]));
const venues = new Map(T('venues').map((v) => [v.id, v]));
const orders = new Map(T('userBookingOrders').map((o) => [o.id, o]));
const levelOf = new Map(T('entryGates').map((g) => [g.id, g.blockLevelId]));
const active = (table, levelId) => T(table).find((g) => g.blockLevelId === levelId && g.isActive)?.name ?? '';

// The admin seed starts this event "now + 2 days" (events.ts), so its date is stored relative.
const RELATIVE_HOURS = { 3: [48, 56] };

/** One checker on one gate of one event: a row of GET ticket-checker-gate/event-info. */
const assignments = T('ticketCheckerGates').flatMap((gate) => (gate.users ?? []).map((user) => {
  const event = events.get(gate.eventId);
  return {
    userId: user.userId, userName: user.name, download: !!user.isDownloadEnable,
    gateId: gate.gateId, gateIds: gate.gateIds ?? [], gateName: gate.gateName, galleries: gate.galleryNames ?? '',
    eventLongId: event.id, eventId: gate.eventId, eventName: event.name, cover: event.eventCoverImage,
    programId: Number(event.programId), venue: venues.get(Number(event.venueId))?.name ?? '',
    start: event.startDateTime, end: event.endDateTime,
  };
}));

/** Tickets a checker can download (every ticket of the gate's levels), then two more per level of every event:
    tickets a checker may be shown at the gate though they are not in the download (other gate, other event). */
const tickets = [];
const seen = new Set();
const add = (row, set) => {
  if (seen.has(row.ticketNumber)) return;
  seen.add(row.ticketNumber);
  const order = orders.get(row.orderId);
  tickets.push({
    n: row.ticketNumber, e: events.get(row.eventId)?.id, l: row.levelId, set,
    g: row.galleryName, b: row.blockName, v: row.levelName, s: row.status, k: row.ticketType, a: row.action ?? '',
    seat: row.seatNo || '', name: row.reservationId ? '' : order?.customerName ?? '', phone: row.reservationId ? '' : order?.customerPhone ?? '',
  });
};
for (const a of assignments) {
  const levels = new Set(a.gateIds.map((id) => levelOf.get(id)));
  a.levels = [...levels];
  for (const row of T('tickets')) if (row.eventId === a.eventId && levels.has(row.levelId)) add(row, `${a.eventLongId}|${a.gateId}`);
}
const perLevel = new Map();
for (const row of T('tickets')) {
  if (row.status !== 'Generated' || seen.has(row.ticketNumber)) continue;
  const key = `${row.eventId}|${row.levelId}`;
  if ((perLevel.get(key) ?? 0) >= 2) continue;
  perLevel.set(key, (perLevel.get(key) ?? 0) + 1);
  add(row, '');
}

// every level with an entry gate, so a level that has no ticket yet (one sold during a demo) has its gate names too
const places = {};
for (const levelId of new Set([...T('entryGates').map((g) => g.blockLevelId), ...tickets.map((t) => t.l)])) {
  places[levelId] = [active('entryGates', levelId), active('miniGates', levelId)];
}
const customers = [...new Map(T('userBookingOrders').map((o) => [o.customerName, [o.customerName, o.customerPhone]])).values()].slice(0, 12);
// The highest ticket sequence of each event, so a ticket "sold" during a demo numbers on from there.
const lastTicketSeq = {};
for (const row of T('tickets')) {
  const id = events.get(row.eventId)?.id;
  if (id) lastTicketSeq[id] = Math.max(lastTicketSeq[id] ?? 0, Number(row.ticketNumber.split('-')[1]) ?? 0);
}

const seed = {
  generatedAt: new Date().toISOString(),
  checkers: T('ticketCheckers').map((c) => ({ userId: c.userId, name: c.name, phone: c.phone.replace(/^\+8800?/, ''), email: c.email, isActive: c.isActive !== false })),
  assignments,
  events: T('events').map((e) => ({ id: e.id, name: e.name, programId: Number(e.programId), start: e.startDateTime, end: e.endDateTime, published: !!e.isPublished })),
  tickets, places, customers, lastTicketSeq,
};
const js = `// generated by tools/export-seed.mjs from prototypes/rvl-gobcb-admin-portal on ${seed.generatedAt.slice(0, 10)} — do not edit\n` +
  `// fields: n ticket number, e event long id, l level id, set "<event>|<gate>" when the ticket is in a checker's download, s status, k type, a action\n` +
  `const RELATIVE_HOURS = ${JSON.stringify(RELATIVE_HOURS)};\nconst SEED = ${JSON.stringify(seed)};\n`;
writeFileSync(join(root, 'js/seed.js'), js);
console.log(`${seed.checkers.length} checkers, ${assignments.length} gate assignments, ${tickets.length} tickets → js/seed.js`);
