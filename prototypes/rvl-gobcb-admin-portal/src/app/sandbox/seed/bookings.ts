// GOBCB sandbox — seed: booking orders and tickets derived from the seeded events.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Runs after the events seed: every published event with prices gets a plausible
// sales history — the 22 Jan 2027 Mirpur ODI about 70 % sold, live matches about
// 90 %, past matches complete. Orders use priceBreakdown with the event's charge
// settings; ticket numbers follow the event's prefix. Past and live matches also
// get gate scans (a few duplicated and manual entries) for the checker reports.
// Everything is generated from seededRandom, so the totals are stable per reset.

import { SandboxDb } from '../db';
import { seatsList } from '../rules/convert';
import { eventStatus } from '../rules/events';
import { priceBreakdown, round2 } from '../rules/pricing';
import { orderNumber, pad, ticketNumber } from '../rules/tickets';
import { DEMO_PORTAL_USER } from './users';
import { seededRandom, pick } from '../rules/convert';

const MAX_TICKETS_PER_EVENT = 800;
const MAX_TICKETS_PER_LEVEL = 250;

const CUSTOMERS: [string, string][] = [
  ['Rahim Uddin', 'rahim.uddin'], ['Sabbir Ahmed', 'sabbir.ahmed'], ['Tanvir Hasan', 'tanvir.hasan'],
  ['Nadia Islam', 'nadia.islam'], ['Farhan Kabir', 'farhan.kabir'], ['Mitu Rahman', 'mitu.rahman'],
  ['Jubayer Alam', 'jubayer.alam'], ['Sadia Hoque', 'sadia.hoque'], ['Rakibul Islam', 'rakibul.islam'],
  ['Tasnim Akter', 'tasnim.akter'], ['Arif Chowdhury', 'arif.chowdhury'], ['Shormi Das', 'shormi.das'],
  ['Naimul Karim', 'naimul.karim'], ['Puja Saha', 'puja.saha'], ['Rezaul Haque', 'rezaul.haque'],
  ['Maliha Rahman', 'maliha.rahman'], ['Shahriar Alam', 'shahriar.alam'], ['Nusrat Emdad', 'nusrat.emdad'],
  ['Tanjid Hossain', 'tanjid.hossain'], ['Farzana Rahman', 'farzana.rahman'], ['Imran Hossain', 'imran.hossain'],
  ['Sumaiya Akter', 'sumaiya.akter'], ['Mahmudul Karim', 'mahmudul.karim'], ['Lamia Chowdhury', 'lamia.chowdhury'],
];

const PAY_METHODS: Record<number, string[]> = { 1: ['bKash', 'Nagad', 'Rocket', 'Visa'], 2: ['VISA', 'Mastercard', 'bKash', 'City Bank'] };

/** Checker stand-ins, used when the users seed has not created checker accounts. */
const BUILT_IN_CHECKERS = [
  { userId: 'sandbox-checker-01', name: 'Rakibul Hasan' },
  { userId: 'sandbox-checker-02', name: 'Sohel Rana' },
  { userId: 'sandbox-checker-03', name: 'Jahidul Islam' },
  { userId: 'sandbox-checker-04', name: 'Tanvir Ahmed' },
  { userId: 'sandbox-checker-05', name: 'Mahfuz Rahman' },
  { userId: 'sandbox-checker-06', name: 'Al Amin' },
];

/** Status mix per event state: [status, weight out of 100]. */
const STATUS_PROFILES: Record<string, [string, number][]> = {
  Past: [['Generated', 85], ['Paid', 5], ['Failed', 5], ['Cancelled', 5]],
  Running: [['Generated', 55], ['Paid', 18], ['Requested', 9], ['Pending', 4], ['Failed', 8], ['Cancelled', 6]],
  Upcoming: [['Paid', 40], ['Generated', 32], ['Requested', 12], ['Pending', 6], ['Failed', 6], ['Cancelled', 4]],
};

const isoLocal = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}T${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(date.getSeconds(), 2)}`;

const guid = (random: () => number): string =>
  'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const value = Math.floor(random() * 16);
    return (c === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });

const weightedPick = (random: () => number, entries: [string, number][]): string => {
  const roll = random() * entries.reduce((total, [, weight]) => total + weight, 0);
  let acc = 0;
  for (const [value, weight] of entries) {
    acc += weight;
    if (roll < acc) return value;
  }
  return entries[entries.length - 1][0];
};

const phoneOf = (random: () => number): string => {
  const operator = pick(random, ['17', '18', '19', '16', '13', '14']);
  let rest = '';
  for (let i = 0; i < 8; i++) rest += Math.floor(random() * 10);
  return `+880${operator}${rest}`;
};

export function seedBookings(db: SandboxDb): void {
  const events = db.table('events').rows;
  if (!events.length) return;
  const now = new Date();
  const orderSeqs = new Map<number, number>();
  const ticketSeqs = new Map<number, number>();

  for (const event of events) {
    const settings = db.table('eventSettings').rows.find(s => s.eventId === event.eventId || s.eventId === event.id);
    const details = db.table('eventVenueDetails').rows.filter(d => d.eventId === event.eventId);
    if (!event.isPublished || !settings || !details.length) continue;
    seedEvent(db, event, settings, details, now, orderSeqs, ticketSeqs);
  }
  seedDemoOrders(db);
}

/** [event id, order status]: the demo buyer's orders. The first match of each is taken over, so counts and numbers stay as generated. */
const DEMO_ORDERS: [number, string][] = [[1, 'Generated'], [1, 'Paid'], [1, 'Cancelled'], [3, 'Paid'], [5, 'Generated']];

function seedDemoOrders(db: SandboxDb): void {
  const demo = DEMO_PORTAL_USER;
  for (const [eventId, status] of DEMO_ORDERS) {
    const event = db.table('events').get(eventId);
    const order = db.table('userBookingOrders').rows.find(o => o.eventId === event?.eventId && o.status === status && o.userId !== demo.userId);
    if (!order) continue;
    Object.assign(order, {
      userId: demo.userId,
      customerName: demo.name,
      customerPhone: demo.phone,
      user: { name: demo.name, email: demo.email, phone: demo.phone, verification_type: demo.verificationType, verification_id: demo.verificationId },
    });
  }
}

function seedEvent(
  db: SandboxDb,
  event: any,
  settings: any,
  details: any[],
  now: Date,
  orderSeqs: Map<number, number>,
  ticketSeqs: Map<number, number>,
): void {
  const random = seededRandom(1009 + Number(event.id) * 7919);
  const status = eventStatus({ startDateTime: event.startDateTime, endDateTime: event.endDateTime }, now);
  const fraction = status === 'Past' ? 1 : status === 'Running' ? 0.9 : 0.7;
  const program = db.table('programs').get(Number(event.programId));
  const year = new Date(event.startDateTime).getFullYear();
  if (!orderSeqs.has(Number(event.programId))) {
    orderSeqs.set(Number(event.programId), db.table('userBookingOrders').rows.filter(o => Number(o.programId) === Number(event.programId)).length);
  }
  if (!ticketSeqs.has(Number(event.id))) {
    ticketSeqs.set(Number(event.id), db.table('tickets').rows.filter(t => t.eventId === event.eventId).length);
  }

  let budget = MAX_TICKETS_PER_EVENT;
  // Seat labels can repeat across levels ("A1" in two galleries), so usage is keyed per level.
  const usedSeats = new Set<string>();
  const seatKey = (detail: any, seat: string): string => `${detail.blockLevelId}:${seat}`;
  for (const detail of [...details].sort((a, b) => Number(b.seatingCapacity) - Number(a.seatingCapacity))) {
    if (budget <= 0) break;
    const level = db.table('blockLevels').get(Number(detail.blockLevelId));
    const pool = level?.hasSeats ? seatsList(level.seats) : [];
    let target = Math.min(Math.round(Number(detail.seatingCapacity || 0) * fraction), budget, MAX_TICKETS_PER_LEVEL);
    while (target > 0 && budget > 0) {
      const quantity = Math.min(1 + Math.floor(random() * 4), target, budget);
      createOrder(db, event, settings, detail, program, year, quantity, random, now, status, orderSeqs, ticketSeqs, pool, usedSeats, seatKey);
      target -= quantity;
      budget -= quantity;
    }
  }

  seedReservations(db, event, details, random, now, ticketSeqs, usedSeats, seatKey);

  seedReservations(db, event, details, random, now, ticketSeqs, usedSeats, seatKey);
  if (status !== 'Upcoming') seedScans(db, event, random, now);
}

function createOrder(
  db: SandboxDb,
  event: any,
  settings: any,
  detail: any,
  program: any,
  year: number,
  quantity: number,
  random: () => number,
  now: Date,
  status: string,
  orderSeqs: Map<number, number>,
  ticketSeqs: Map<number, number>,
  pool: string[],
  usedSeats: Set<string>,
  seatKey: (detail: any, seat: string) => string,
): void {
  const [customerName, emailId] = pick(random, CUSTOMERS);
  const discount = random() < 0.12 ? round2(Math.min(Number(detail.pricePerSeat), 100 + Math.floor(random() * 4) * 50)) : 0;
  const breakdown = priceBreakdown(Number(detail.pricePerSeat), quantity, settings, discount);
  const orderStatus = weightedPick(random, STATUS_PROFILES[status] ?? STATUS_PROFILES['Upcoming']);
  const gateway = random() < 0.55 ? 1 : 2;
  const sequence = (orderSeqs.get(Number(event.programId)) ?? 0) + 1;
  orderSeqs.set(Number(event.programId), sequence);

  // Created while the event was on sale: past events sold before the match, live ones over the last two weeks.
  const createdAt = new Date(status === 'Past' ? new Date(event.startDateTime).getTime() - (1 + random() * 9) * 86_400_000 - random() * 12 * 3_600_000
    : now.getTime() - (1 + random() * (status === 'Running' ? 13 : 5)) * 86_400_000 - random() * 20 * 3_600_000);

  // A gateway sometimes settled a different amount than the portal billed (F33 Payment Discrepancy).
  let paidAmount = ['Paid', 'Requested', 'Generated'].includes(orderStatus) ? breakdown.payable : 0;
  if (orderStatus === 'Paid' && random() < 0.14) {
    paidAmount = round2(breakdown.payable + (random() < 0.5 ? 1 : -1) * (100 + Math.floor(random() * 8) * 100));
  }

  const txnId = `${gateway === 1 ? 'DGP' : 'SSL'}${Math.floor(random() * 0xfffffff).toString(16).toUpperCase()}${Math.floor(random() * 0xffff)}`;
  const phone = phoneOf(random);
  const order = db.table('userBookingOrders').insert({
    publicId: guid(random),
    orderNumber: orderNumber(program?.shortName ?? 'ORD', year, sequence),
    eventId: event.eventId,
    programId: Number(event.programId),
    venueId: Number(event.venueId),
    blockLevelId: Number(detail.blockLevelId),
    userId: `sandbox-user-${Math.floor(random() * 0xffffff).toString(16).padStart(6, '0')}`,
    customerName,
    customerPhone: phone,
    quantity,
    unitPrice: Number(detail.pricePerSeat),
    grossAmount: breakdown.gross,
    discountAmount: breakdown.discount,
    vatAmount: breakdown.vat,
    serviceChargeAmount: breakdown.serviceCharge,
    payableAmount: breakdown.payable,
    status: orderStatus,
    paymentGateway: gateway,
    transactionId: txnId,
    paidAmount,
    createdAt: isoLocal(createdAt),
    eventName: event.name,
    user: {
      name: customerName,
      email: `${emailId}@gmail.com`,
      phone,
      verification_type: 'NID',
      verification_id: String(1000000000 + Math.floor(random() * 8999999999)),
    },
    paymentInfo: JSON.stringify({
      data: {
        amount: paidAmount || breakdown.payable,
        payment_method: pick(random, PAY_METHODS[gateway] ?? ['bKash']),
        message: paidAmount !== breakdown.payable ? (paidAmount > breakdown.payable ? 'Over charged by gateway' : 'Partially settled') : 'Successful',
        unique_txn_id: `${gateway === 1 ? 'DG' : 'SSL'}${Math.floor(random() * 0xffffffff).toString(16).toUpperCase()}`,
        txn_number: String(100000 + Math.floor(random() * 899999)),
      },
    }),
  });

  // Tickets exist once payment succeeded: Paid orders hold Active tickets, requests hold Requested ones.
  const ticketStatus = orderStatus === 'Generated' ? 'Generated' : orderStatus === 'Requested' ? 'Requested' : 'Active';
  if (!['Paid', 'Requested', 'Generated'].includes(orderStatus)) return;
  const prefix = String(settings.ticketNumberPrefix || 'TCK');
  for (let i = 0; i < quantity; i++) {
    const seq = (ticketSeqs.get(Number(event.id)) ?? 0) + 1;
    ticketSeqs.set(Number(event.id), seq);
    const seat = pool.find(candidate => !usedSeats.has(seatKey(detail, candidate))) ?? '';
    if (seat) usedSeats.add(seatKey(detail, seat));
    db.table('tickets').insert({
      ticketNumber: ticketNumber(prefix, Number(event.id), seq),
      orderId: order.id,
      eventId: event.eventId,
      programId: Number(event.programId),
      levelId: Number(detail.blockLevelId),
      galleryName: detail.galleryName,
      blockName: detail.blockName,
      levelName: detail.levelName,
      price: Number(detail.pricePerSeat),
      status: ticketStatus,
      reservationId: null,
      seatNo: seat,
      isUsed: false,
      checkedAt: null,
      checkedBy: null,
      gateId: null,
      gateName: '',
      createdAt: order.createdAt,
      action: ticketStatus,
      ticketType: 'Online',
      bookingOrderPublicId: order.publicId,
    });
  }
}

/**
 * Complimentary / Partner holds for the Generate Tickets screen — created only for
 * levels that have no reservation yet, so the events seed's own rows stay untouched.
 */
function seedReservations(
  db: SandboxDb,
  event: any,
  details: any[],
  random: () => number,
  now: Date,
  ticketSeqs: Map<number, number>,
  usedSeats: Set<string>,
  seatKey: (detail: any, seat: string) => string,
): void {
  const prefix = String(db.table('eventSettings').rows.find(s => s.eventId === event.eventId)?.ticketNumberPrefix || 'TCK');
  const kinds = [
    { type: 'Complimentary', category: 'DigitalPrint', fill: 'partial', merge: 'None', zip: 'None' },
    { type: 'Partner', category: 'Printing', fill: 'all', merge: 'Merged', zip: 'Zipped' },
    { type: 'Complimentary', category: 'ReservedOnly', fill: 'none', merge: 'None', zip: 'None' },
  ];
  let kindIndex = 0;
  for (const detail of details) {
    if (db.table('seatReservations').rows.some(r => r.eventId === event.eventId && Number(r.blockLevelId) === Number(detail.blockLevelId))) continue;
    const kind = kinds[kindIndex++ % kinds.length];
    const level = db.table('blockLevels').get(Number(detail.blockLevelId));
    const pool = level?.hasSeats ? seatsList(level.seats).filter(seat => !usedSeats.has(seatKey(detail, seat))) : [];
    const size = pool.length ? Math.min(pool.length, 8 + Math.floor(random() * 12)) : 30 + Math.floor(random() * 30);
    const seats = pool.slice(0, size);
    seats.forEach(seat => usedSeats.add(seatKey(detail, seat)));
    const reservation = db.table('seatReservations').insert({
      publicId: guid(random),
      ref: `RES-${pad(Number(event.id), 2)}${pad(kindIndex, 2)}`,
      eventId: event.eventId,
      programId: Number(event.programId),
      venueId: Number(event.venueId),
      galleryId: Number(detail.venueGalleryId ?? 0),
      blockId: Number(detail.galleryBlockId ?? 0),
      blockLevelId: Number(detail.blockLevelId),
      galleryName: detail.galleryName,
      blockName: detail.blockName,
      levelName: detail.levelName,
      type: kind.type,
      reservationCategory: kind.category,
      numberOfSeats: size,
      seats,
      availableSeats: kind.fill === 'none' ? seats : [],
      action: 'Reserved',
      status: 'Generated',
      mergeStatus: kind.merge,
      zipStatus: kind.zip,
      releasedSeats: [],
      blankTicketPreviewUrl: '',
      createdAt: isoLocal(new Date(now.getTime() - (2 + random() * 10) * 86_400_000)),
      createdBy: 'System',
    });

    const fill = kind.fill === 'all' ? size : kind.fill === 'partial' ? Math.max(Math.round(size * 0.6), 1) : 0;
    for (let i = 0; i < fill; i++) {
      const seq = (ticketSeqs.get(Number(event.id)) ?? 0) + 1;
      ticketSeqs.set(Number(event.id), seq);
      db.table('tickets').insert({
        ticketNumber: ticketNumber(prefix, Number(event.id), seq),
        orderId: 0,
        eventId: event.eventId,
        programId: Number(event.programId),
        levelId: Number(detail.blockLevelId),
        galleryName: detail.galleryName,
        blockName: detail.blockName,
        levelName: detail.levelName,
        price: 0,
        status: 'Generated',
        reservationId: reservation.publicId,
        seatNo: seats[i] ?? '',
        isUsed: false,
        checkedAt: null,
        checkedBy: null,
        gateId: null,
        gateName: '',
        createdAt: reservation.createdAt,
        action: 'Generated',
        ticketType: kind.type,
        bookingOrderPublicId: '',
      });
    }
    reservation.availableSeats = seats.slice(fill);
  }
}

/** Gate assignments for an event: the program/event seed's rows, else the venue's entry gates. */
function gatesOfEvent(db: SandboxDb, event: any, details: any[]): { gateId: number; gateName: string }[] {
  const assignments = db.table('ticketCheckerGates').rows.filter(g => g.eventId === event.eventId);
  if (assignments.length) {
    return assignments.map(g => ({ gateId: Number(g.gateId ?? g.id), gateName: String(g.gateName ?? `Gate ${g.id}`) }));
  }
  const gates = new Map<number, string>();
  for (const detail of details) {
    for (const gate of db.table('entryGates').rows.filter(g => Number(g.blockLevelId) === Number(detail.blockLevelId))) {
      gates.set(Number(gate.id), String(gate.name));
    }
  }
  return [...gates.entries()].slice(0, 8).map(([gateId, gateName]) => ({ gateId, gateName }));
}

/** Scan the sold and complimentary tickets of a played (past or live) match at the gates. */
function seedScans(db: SandboxDb, event: any, random: () => number, now: Date): void {
  const details = db.table('eventVenueDetails').rows.filter(d => d.eventId === event.eventId);
  const gates = gatesOfEvent(db, event, details);
  const checkers = db.table('ticketCheckers').rows.filter(c => c.userId && c.name && c.isActive !== false).map(c => ({ userId: String(c.userId), name: String(c.name) }));
  const people = checkers.length ? checkers : BUILT_IN_CHECKERS;
  const tickets = db.table('tickets').rows.filter(t => t.eventId === event.eventId && t.status !== 'Requested');
  if (!gates.length || !tickets.length) return;
  const started = new Date(event.startDateTime).getTime();
  const scanMoment = (): string => isoLocal(new Date(Math.min(started + random() * 5 * 3_600_000, now.getTime() - random() * 1_800_000)));

  let index = 0;
  for (const ticket of tickets) {
    if (random() > 0.88) continue; // some tickets never entered
    const first = gates[Math.floor(random() * gates.length)];
    const checker = people[Math.floor(random() * people.length)];
    const checkedAt = scanMoment();
    db.table('checkedTickets').insert({
      eventId: Number(event.id),
      ticketId: ticket.id,
      ticketNumber: ticket.ticketNumber,
      gateId: first.gateId,
      gateName: first.gateName,
      checkerId: checker.userId,
      checkerName: checker.name,
      checkedAt,
      manualEntry: false,
    });
    ticket.isUsed = true;
    ticket.checkedAt = checkedAt;
    ticket.checkedBy = checker.userId;
    ticket.gateId = first.gateId;
    ticket.gateName = first.gateName;
    index += 1;

    // A few tickets were scanned twice — re-entering the same gate, or a friend trying
    // another gate with the same ticket (duplicate entries) — or typed in by hand.
    if (index % 18 === 5 || index % 24 === 14) {
      const sameGate = index % 18 === 5;
      const other = sameGate ? first : gates[(gates.indexOf(first) + 1) % gates.length];
      const otherChecker = people[Math.floor(random() * people.length)];
      db.table('checkedTickets').insert({
        eventId: Number(event.id),
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        gateId: other.gateId,
        gateName: other.gateName,
        checkerId: otherChecker.userId,
        checkerName: otherChecker.name,
        checkedAt: isoLocal(new Date(new Date(checkedAt).getTime() + (2 + random() * 20) * 60_000)),
        manualEntry: false,
      });
    }
    if (index % 27 === 11) {
      const gate = gates[Math.floor(random() * gates.length)];
      const checker = people[Math.floor(random() * people.length)];
      db.table('checkedTickets').insert({
        eventId: Number(event.id),
        ticketId: ticket.id,
        ticketNumber: ticket.ticketNumber,
        gateId: gate.gateId,
        gateName: gate.gateName,
        checkerId: checker.userId,
        checkerName: checker.name,
        checkedAt: scanMoment(),
        manualEntry: true,
      });
    }
  }
}
