// Mock data. The real app gets all of this from the backend.
// Programs, events, venues, galleries, prices, charges, promos and numbering come from js/seed.js, which
// tools/export-seed.mjs generates from the admin prototype's sandbox seed (the same source the user portal
// and checker app use). Only the demo user's own orders and issue are written here.
const DEMO = { phone: SEED.demo.user.phone.slice(4), password: SEED.demo.user.password, otp: '123456', promo: 'BDSLGRY' };

const HOUR = 3600000;
const PHOTOS = ['carousel_content.png', 'sports.png']; // stand-in event photos; the backend serves the real ones
// The app's bundled logos for the BPL sides; any other side uses the badge the seed carries.
const TEAM_LOGOS = {
  'Dhaka Capitals': 'dhaka.png', 'Rangpur Riders': 'rangpur_riders.png', 'Fortune Barishal': 'fortune_barishal.png',
  'Khulna Tigers': 'khulna_tigers.png', 'Chattogram Kings': 'chattogram_challengers.png', 'Sylhet Strikers': 'sylhet.png',
};
const asset = (src) => (!src || /^(data:|assets\/|\.\.\/)/.test(src) ? src : `assets/${src}`);

function day(offset, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(hour, minute, 0, 0);
  return d;
}

const seedEvent = (eventId) => SEED.events.find((e) => `e${e.id}` === eventId);
const programOf = (eventId) => SEED.programs.find((p) => p.id === seedEvent(eventId).programId);
const venueSvg = (eventId) => SEED.venues[seedEvent(eventId).venueId].svg;
/** The program's VAT and service charge, in the shape calculateCost takes. */
function chargesFor(eventId) {
  const s = SEED.settings[seedEvent(eventId).programId];
  return { vatPct: s.vat, vatInclusive: s.isVatInclusive, scPct: s.serviceCharge };
}

const running = (row) => row.isActive !== false && new Date(row.startDateTime) <= Date.now() && new Date(row.endDateTime) >= Date.now() && !(row.usedCount >= row.totalUsageLimit);
const covers = (row, event, galleryId) => row.programId === event.programId && (!row.eventIds?.length || row.eventIds.includes(event.id))
  && (!row.galleryIds?.length || row.galleryIds.map(String).includes(String(galleryId)));
/** The running program discount on a gallery (percentage or fixed per ticket), as the portal shows it. */
const systemDiscount = (event, galleryId) => SEED.discounts.find((d) => running(d) && covers(d, event, galleryId)) ?? null;
/** An offer row as calculateCost's arguments: discountPct/discountFixed or promoPct/promoFixed. */
const offerArgs = (row, name) => (!row ? {} : { [`${name}${row.discountType === 1 ? 'Pct' : 'Fixed'}`]: row.discountValue });
/** The promo a typed code resolves to for the draft's event and gallery, or undefined. */
const promoFor = (code, eventId, galleryId) => SEED.promoCodes.find((p) => p.code === String(code).toUpperCase() && running(p) && covers(p, seedEvent(eventId), galleryId));

const when = (iso, hours) => (iso ? new Date(iso) : new Date(Date.now() + hours * HOUR));
const EVENTS = SEED.events.map((e, i) => {
  const venue = SEED.venues[e.venueId];
  const startTime = when(e.start, e.startsInHours);
  const endTime = when(e.end, e.endsInHours);
  const img = PHOTOS[i % PHOTOS.length];
  return {
    id: `e${e.id}`, programId: e.programId, program: SEED.programs.find((p) => p.id === e.programId).shortName,
    eventName: e.name, location: { venueLocation: venue.name, district: venue.district },
    availability: e.availability, price: e.price, img, duration: e.duration, startTime, endTime,
    subEvents: e.segments.map((s) => ({
      eventType: s.type.toLowerCase(), title: s.name, imgUrl: img,
      team1Name: s.team1, team1Logo: TEAM_LOGOS[s.team1] ?? s.team1Logo, team2Name: s.team2, team2Logo: TEAM_LOGOS[s.team2] ?? s.team2Logo,
      startTime: s.start ? new Date(s.start) : startTime, endTime: s.end ? new Date(s.end) : endTime,
    })),
  };
}).filter((e) => e.endTime > Date.now()); // the app lists upcoming events only

const PROGRAMS = SEED.programs.filter((p) => EVENTS.some((e) => e.programId === p.id));
const PRICING = SEED.pricing.filter((p) => PROGRAMS.some((g) => g.id === p.programId));

/** The event's venue layout and prices, in the shape the booking pickers use. */
function galleriesOf(eventId) {
  const e = seedEvent(eventId);
  const perOrder = SEED.settings[e.programId].allowableMaximumSeatPerOrder;
  return e.galleries.map((g) => ({
    id: g.id, name: g.name, svgKey: g.svgKey, discount: systemDiscount(e, g.id),
    galleryBlocks: g.blocks.map((b) => ({
      id: b.id, name: b.name, svgKey: b.svgKey,
      blockLevels: b.levels.map((l) => ({ id: l.id, name: l.name, svgKey: l.svgKey, pricePerSeat: l.price, availableCapacity: Math.min(perOrder, l.left), seats: l.seats })),
    })),
  }));
}

/** The seats the picker shows: the level's real labels and sold flags, or a generic free grid for a level without seat numbers. */
const seatsOf = (level) => (level?.seats?.length ? level.seats.map(([seatNumber, sold]) => ({ seatNumber, booked: !!sold }))
  : Array.from({ length: 32 }, (_, i) => ({ seatNumber: `${'ABCD'[i >> 3]}${(i % 8) + 1}`, booked: false })));

const pad = (n, width) => String(n).padStart(width, '0');

/** The demo buyer's orders on the events the app lists, exactly as the admin seed holds them. */
function seedBookings() {
  const u = SEED.demo.user;
  return SEED.demo.orders.filter((o) => EVENTS.some((e) => e.id === `e${o.eventId}`)).map((o) => ({
    eventId: `e${o.eventId}`, userName: u.name, userContact: u.phone, gallery: o.gallery, block: o.block, row: o.level,
    pricePerSeat: o.unitPrice, discount: o.discount, promoDiscount: 0, promoCode: '', subTotal: o.gross, serviceCharge: o.serviceCharge,
    totalVat: o.vat, totalCharge: o.payable, method: o.method, txnId: o.txn, oneIdSync: 'notSynced',
    orderId: o.orderNumber, status: o.status.toLowerCase(), bookingDate: new Date(o.createdAt),
    // a cancelled order has no tickets in the admin seed; keep its quantity
    tickets: o.tickets.length ? o.tickets.map(([ticketId, seat], i) => ({ seat, ticketId, holderName: i ? '' : u.name, holderPhone: i ? '' : u.phone.slice(3) }))
      : Array.from({ length: o.quantity }, () => ({ seat: '', ticketId: '', holderName: '', holderPhone: '' })),
  }));
}

/** The next order number and ticket numbers for a new booking, carrying on from the seed and the bookings so far. */
function nextNumbers(eventId, count, bookings) {
  const e = seedEvent(eventId);
  const program = programOf(eventId);
  const last = (numbers) => Math.max(0, ...numbers.map((n) => Number(n.split('-').pop())));
  const mine = bookings.filter((b) => seedEvent(b.eventId).programId === program.id);
  const orderSeq = Math.max(SEED.seq.order[program.id], last(mine.map((b) => b.orderId))) + 1;
  const ticketSeq = Math.max(SEED.seq.ticket[e.id], last(bookings.filter((b) => b.eventId === eventId).flatMap((b) => b.tickets.map((t) => t.ticketId))));
  const year = EVENTS.find((x) => x.id === eventId).startTime.getFullYear();
  return { orderId: `${program.shortName}-${year}-${pad(orderSeq, 5)}`, ticketIds: Array.from({ length: count }, (_, i) => `${program.prefix}${pad(e.id, 2)}-${pad(ticketSeq + i + 1, 6)}`) };
}

function seedIssues() {
  return SEED.demo.issues.map((i) => ({ ...i, createdAt: new Date(i.createdAt), updatedAt: new Date(i.updatedAt), messages: i.messages.map((m) => ({ ...m, time: new Date(m.time) })) }));
}
