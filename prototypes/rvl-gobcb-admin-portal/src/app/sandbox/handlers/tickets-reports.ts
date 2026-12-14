// GOBCB sandbox — Dashboard, Generate Tickets and Reports.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Mirrors the Admin DashboardController / TicketCheckerGateController, the Booking
// BookingReportController / ReportController / UserBookingOrderController /
// SeatReservationController (summary) and the Ticketing BookingOrderTicketController.
// Tables: userBookingOrders, tickets, checkedTickets (a scan log this group owns),
// seatReservations (read; created by the program/event seed or this group's seed).

import { db, logActivity, Row } from '../db';
import { badRequest, Ctx, notFound, Role, route, ROLES } from '../router';
import { eventStatus, TimedEvent } from '../rules/events';
import { pad, ticketNumber } from '../rules/tickets';
import { round2 } from '../rules/pricing';

const T = (name: string) => db.table(name);

/** Back-office roles the booking/ticketing services' AuthScheme.Admin policy accepts. */
const BACK_OFFICE = ROLES.ALL;
/** Portal roles that see Generate Tickets (everyone but customer support). */
const TICKET_SALES = ROLES.TICKET_SALES;
/** Roles the ticket_operator is not allowed to use are rejected inside the handler. */
const TICKET_BUILDERS: readonly Role[] = ['admin', 'event_manager', 'ticket_manager'];
/** TicketCheckerGateController: Admin, EventManager, BCBPersonnel, TicketChecker. */
const CHECKER_GATE_ROLES: readonly Role[] = ['admin', 'event_manager', 'ticket_operator'];

const SUCCESSFUL = ['Paid', 'Requested', 'Generated'];
const GATEWAY_NAMES: Record<number, string> = { 1: 'DGePay', 2: 'SSLCommerz' };

// ---- lookups -----------------------------------------------------------------

const eventById = (id: number): Row | undefined => T('events').get(id);
const eventByGuid = (guid: string): Row | undefined => T('events').first(e => e.eventId === guid);

function settingsFor(event: Row): Row | undefined {
  return T('eventSettings').first(s => s.eventId === event.eventId || s.eventId === event.id);
}

const detailsFor = (event: Row): Row[] => T('eventVenueDetails').where(d => d.eventId === event.eventId);

const ordersOfEvent = (eventGuid: string): Row[] => T('userBookingOrders').where(o => o.eventId === eventGuid);

const ticketsOfEvent = (eventGuid: string): Row[] => T('tickets').where(t => t.eventId === eventGuid);

const successfulOrders = (orders: Row[]): Row[] => orders.filter(o => SUCCESSFUL.includes(o.status));

/** Online sellable seats of an event = the sum of its level capacities. */
const onlineCapacityOf = (details: Row[]): number => details.reduce((total, d) => total + (Number(d.seatingCapacity) || 0), 0);

const pct = (value: number, base: number): number => (base > 0 ? round2((value * 100) / base) : 0);

const asTimed = (event: Row): TimedEvent => ({ startDateTime: event.startDateTime, endDateTime: event.endDateTime });

/** Seat reservations of an event (rows may come from either seed), as summary views. */
function reservationsOf(eventGuid: string, levelId?: number): Row[] {
  return T('seatReservations')
    .where(r => r.eventId === eventGuid && (levelId === undefined || Number(r.blockLevelId ?? r.levelId) === Number(levelId)))
    .map(reservationSummary);
}

/**
 * ReservationSummary (Booking service DTO) + `netReserved`, the field the
 * Generate Tickets screen actually reads (the real DTO calls it RemainingReserved).
 */
export function reservationSummary(r: Row): Row {
  const tickets = T('tickets').where(t => t.reservationId === r.publicId);
  const generated = tickets.filter(t => t.status === 'Generated');
  const requested = tickets.filter(t => t.status === 'Requested');
  const seatList = (rows: Row[]): string => rows.map(t => t.seatNo || t.seat).filter(Boolean).join(',');
  const ticketedSeats = tickets.map(t => t.seatNo || t.seat).filter(Boolean);
  const reservedSeats: string[] = Array.isArray(r.seats)
    ? r.seats
    : [...new Set([...(Array.isArray(r.availableSeats) ? r.availableSeats : String(r.reservedSeats ?? '').split(',').filter(Boolean)), ...ticketedSeats])];
  const released = Array.isArray(r.releasedSeats) ? r.releasedSeats : String(r.releasedSeats ?? '').split(',').filter(Boolean);
  const reserved = r.numberOfSeats ?? reservedSeats.length;
  const freeSeats = reservedSeats.filter(seat => !generated.concat(requested).some(t => (t.seatNo || t.seat) === seat));
  return {
    id: r.id,
    publicId: r.publicId,
    ref: r.ref,
    // numeric, because the reservation dialogs post it back as ?eventId=
    eventId: Number(eventByGuid(r.eventId)?.id ?? 0),
    galleryId: r.galleryId ?? 0,
    blockId: r.blockId ?? 0,
    levelId: r.blockLevelId ?? r.levelId ?? 0,
    programId: r.programId ?? 0,
    status: r.status ?? 'Generated',
    type: r.type,
    reservationCategory: r.reservationCategory,
    mergeStatus: r.mergeStatus ?? 'None',
    zipStatus: r.zipStatus ?? 'None',
    ticketGeneratedCount: generated.length,
    generatedSeats: seatList(generated),
    ticketRequestedCount: requested.length,
    requestedSeats: seatList(requested),
    reserved: reserved,
    remainingReserved: reserved - released.length,
    reservedSeats: reservedSeats.join(','),
    released: released.length,
    releasedSeats: released.join(','),
    netReserved: reserved - released.length,
    blankTicketPreviewUrl: r.blankTicketPreviewUrl ?? '',
    availableSeats: freeSeats,
  };
}

// ---- dashboard (admin) -------------------------------------------------------

/** DashboardController.GetTileDataAsync — events of the program and its unresolved issues. */
function getTileData(ctx: Ctx): Row {
  const programId = ctx.n('programId');
  const events = programId > 0 ? T('events').where(e => Number(e.programId) === programId) : T('events').rows;
  const open = T('userIssues').where(issue => issue.status !== 'Resolved');
  return { totalEvents: events.length, unResolveIssue: open.length };
}

/** DashboardController.GetEventsByCategoryAsync — the EVENTS BY CATEGORY pie. */
function getEventByCategory(): Row {
  const now = new Date();
  const counts = { totalUpcoming: 0, totalPast: 0, totalRunning: 0 };
  for (const event of T('events').rows) {
    const status = eventStatus(asTimed(event), now);
    if (status === 'Upcoming') counts.totalUpcoming += 1;
    else if (status === 'Past') counts.totalPast += 1;
    else counts.totalRunning += 1;
  }
  return counts;
}

// ---- dashboard (booking) -----------------------------------------------------

/** BookingReportController.GetTicketSalesSummaryAsync — the two dashboard tiles. */
function getTicketSalesSummary(ctx: Ctx): Row {
  const programId = ctx.n('programId');
  const orders = successfulOrders(programId > 0 ? T('userBookingOrders').where(o => Number(o.programId) === programId) : T('userBookingOrders').rows);
  const tickets = ticketsOfOrders(orders);
  return { numberOfTotalTicketSale: tickets.length, amountOfTotalTicketSale: round2(orders.reduce((total, o) => total + Number(o.payableAmount || 0), 0)) };
}

const ticketsOfOrders = (orders: Row[]): Row[] => {
  const ids = new Set(orders.map(o => o.id));
  return T('tickets').where(t => ids.has(t.orderId));
};

/** Upcoming (not yet ended) events with Sales / Capacity / Remaining per event. */
function getUpcomingSevenEvents(ctx: Ctx): Row {
  const programId = ctx.n('programId');
  const now = new Date();
  const events = T('events')
    .rows
    .filter(e => (programId === 0 || Number(e.programId) === programId) && new Date(e.endDateTime) >= now)
    .sort((a, b) => String(a.startDateTime).localeCompare(String(b.startDateTime)))
    .slice(0, 7);
  const successfulOrderIds = new Set(successfulOrders(T('userBookingOrders').rows).map(o => o.id));
  const labels: string[] = [];
  const sales: number[] = [];
  const capacity: number[] = [];
  const remaining: number[] = [];
  for (const event of events) {
    const total = onlineCapacityOf(detailsFor(event));
    const sold = ticketsOfEvent(event.eventId).filter(t => successfulOrderIds.has(t.orderId)).length;
    labels.push(event.name);
    sales.push(sold);
    capacity.push(total);
    remaining.push(Math.max(total - sold, 0));
  }
  return { labels, datasets: [ { label: 'Sales', data: sales }, { label: 'Capacity', data: capacity }, { label: 'Remaining', data: remaining } ] };
}

/** One chart row per day: the payable amount of the orders bought that day. */
function salesByDay(ctx: Ctx, days: number): Row {
  const programId = ctx.n('programId');
  const from = new Date();
    from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - (days - 1));
  const buckets = new Map<string, number>();
  for (let day = new Date(from); day <= new Date(); day.setDate(day.getDate() + 1)) {
    buckets.set(dayKey(day), 0);
  }
  for (const order of T('userBookingOrders').rows) {
    if (!SUCCESSFUL.includes(order.status) || (programId > 0 && Number(order.programId) !== programId)) continue;
    const created = new Date(order.createdAt);
    if (created < from) continue;
    const key = dayKey(created);
    if (buckets.has(key)) buckets.set(key, round2((buckets.get(key) ?? 0) + Number(order.payableAmount || 0)));
  }
  const labels = [...buckets.keys()].map(key => dayLabel(key));
  return { labels, datasets: [ { label: 'Sales', data: [...buckets.values()] } ] };
}

const dayKey = (day: Date): string => `${day.getFullYear()}-${pad(day.getMonth() + 1, 2)}-${pad(day.getDate(), 2)}`;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (key: string): string => {
  const [, month, day] = key.split('-');
  return `${Number(day)} ${MONTHS[Number(month) - 1]}`;
};

const getLastWeekSales = (ctx: Ctx): Row => salesByDay(ctx, 7);
const getLastMonthSales = (ctx: Ctx): Row => salesByDay(ctx, 30);

// ---- checker gate reports ----------------------------------------------------

interface GateStats {
  gateId: number;
  gateName: string;
  scans: Row[];
  duplicated: Set<string>;
}

/** Scans of one event grouped by gate, with the tickets that were scanned more than once there. */
function gateStatsFor(eventId: number): GateStats[] {
  const scans = T('checkedTickets').where(s => Number(s.eventId) === eventId);
  const gates = new Map<number, GateStats>();
  for (const scan of scans) {
    let gate = gates.get(scan.gateId);
    if (!gate) gates.set(scan.gateId, gate = { gateId: scan.gateId, gateName: scan.gateName, scans: [], duplicated: new Set<string>() });
    gate.scans.push(scan);
  }
  for (const gate of gates.values()) {
    const seen = new Map<string, number>();
    for (const scan of gate.scans) seen.set(scan.ticketNumber, (seen.get(scan.ticketNumber) ?? 0) + 1);
    for (const [ticketNumber, count] of seen) if (count > 1) gate.duplicated.add(ticketNumber);
  }
  return [...gates.values()];
}

const scansOfGate = (gate: GateStats, manual: boolean): Row[] => gate.scans.filter(s => !!s.manualEntry === manual);

/** TicketCheckerGateManager.GetCheckerGateReport — treeTable of gates → checkers. */
function getCheckerGateReport(ctx: Ctx): Row[] {
  const eventId = ctx.p('eventId');
  if (!eventById(eventId)) throw notFound('Event');
  return gateStatsFor(eventId).map(gate => {
    const checkers = new Map<string, Row>();
    for (const scan of gate.scans) {
      const row = checkers.get(scan.checkerName) ?? { ticketCheckerName: scan.checkerName, entryCount: 0, manualEntryCount: 0, duplicateEntryCount: 0 };
      row.entryCount += 1;
      if (scan.manualEntry) row.manualEntryCount += 1;
      if (gate.duplicated.has(scan.ticketNumber)) row.duplicateEntryCount += 1;
      checkers.set(scan.checkerName, row);
    }
    return {
      data: {
        ticketCheckerGateName: gate.gateName,
        ticketCheckerName: '',
        entryCount: gate.scans.length,
        manualEntryCount: gate.scans.filter(s => s.manualEntry).length,
        duplicateEntryCount: gate.duplicated.size,
        eventId,
        ticketCheckerGateId: String(gate.gateId),
      },
      children: [...checkers.values()],
    };
  });
}

/** CheckedTicketManager.GetDuplicateScannedTicketReportAsync — one row per gate. */
function getDuplicateEntries(ctx: Ctx): Row[] {
  const eventId = ctx.n('eventId');
  return gateStatsFor(eventId).map(gate => ({
    ticketCheckerGateName: gate.gateName,
    gateId: String(gate.gateId),
    scannedTickets: gate.scans.length - scansOfGate(gate, true).length,
    manualEntry: scansOfGate(gate, true).length,
    duplicateEntry: gate.duplicated.size,
  }));
}

/** CheckedTicketManager.GetDuplicateScannedTicketDetailsReportAsync — duplicated tickets with their scan times. */
function getDuplicateEntryDetails(ctx: Ctx): Row[] {
  const eventId = ctx.n('eventId');
  const gateId = ctx.q('ticketCheckerGateId');
  const byGate = gateId ? gateStatsFor(eventId).filter(gate => String(gate.gateId) === gateId) : gateStatsFor(eventId);
  const rows: Row[] = [];
  for (const gate of byGate) {
    const tickets = new Map<string, Row[]>();
    for (const scan of gate.scans) {
      const list = tickets.get(scan.ticketNumber) ?? [];
      list.push(scan);
      tickets.set(scan.ticketNumber, list);
    }
    for (const [ticketNumber, scans] of tickets) {
      if (scans.length < 2) continue;
      rows.push({
        ticketNumber,
        gate: gate.gateName,
        checkerName: scans.map(s => s.checkerName).join(', '),
        entryTime: scans.map(s => s.checkedAt).join(', '),
        entryCount: scans.length,
      });
    }
  }
  return rows;
}

/** CheckedTicketManager.GetBulkTicketsAsync — the CSV export rows of the checker report. */
function exportCheckerReport(ctx: Ctx): Row[] {
  const eventId = ctx.p('eventId');
  const rows: Row[] = [];
  for (const gate of gateStatsFor(eventId)) {
    const tickets = new Map<string, Row[]>();
    for (const scan of gate.scans) {
      const list = tickets.get(scan.ticketNumber) ?? [];
      list.push(scan);
      tickets.set(scan.ticketNumber, list);
    }
    for (const [ticketNumber, scans] of tickets) {
      rows.push({
        ticketNumber,
        ticketCheckerGateName: gate.gateName,
        ticketType: T('tickets').first(t => t.ticketNumber === ticketNumber)?.ticketType ?? 'Online',
        ticketCheckerName: scans[0].checkerName,
        entryCount: scans.length,
      });
    }
  }
  return rows;
}

const gateIdsFrom = (ctx: Ctx): string[] => (Array.isArray(ctx.body) ? ctx.body : []).map(id => String(id));

/** CheckedTicketManager.GetDuplicateScannedTicketNumbersAsync — ticket numbers scanned twice at the gates. */
function getDuplicateTickets(ctx: Ctx): string[] {
  const eventId = ctx.p('eventId');
  const gateIds = gateIdsFrom(ctx);
  if (!gateIds.length) throw badRequest('TicketCheckerGateIds are required.');
  return getDuplicateEntryDetailsOf(eventId, gateIds).map(row => row.ticketNumber);
}

/** CheckedTicketManager.GetManualEntryTicketsNumberAsync — manually typed entries of the gates. */
function getManualEntryTickets(ctx: Ctx): string[] {
  const eventId = ctx.p('eventId');
  const gateIds = gateIdsFrom(ctx);
  if (!gateIds.length) throw badRequest('TicketCheckerGateIds are required.');
  return T('checkedTickets')
    .where(s => Number(s.eventId) === eventId && gateIds.includes(String(s.gateId)) && !!s.manualEntry)
    .map(s => s.ticketNumber);
}

function getDuplicateEntryDetailsOf(eventId: number, gateIds: string[]): Row[] {
  const byGate = gateStatsFor(eventId).filter(gate => gateIds.includes(String(gate.gateId)));
  const rows: Row[] = [];
  for (const gate of byGate) {
    const tickets = new Map<string, Row[]>();
    for (const scan of gate.scans) {
      const list = tickets.get(scan.ticketNumber) ?? [];
      list.push(scan);
      tickets.set(scan.ticketNumber, list);
    }
    for (const [ticketNumber, scans] of tickets) if (scans.length > 1) rows.push({ ticketNumber, entryCount: scans.length });
  }
  return rows;
}

// ---- booking orders ----------------------------------------------------------

/** UserBookingOrderManager.GetAllByEvent — the Booking Orders page list. */
function listBookingOrders(ctx: Ctx): Row {
  const eventGuid = ctx.params['eventId'];
  const event = eventByGuid(eventGuid);
  if (!event) throw notFound('Event');
  const status = ctx.q('status');
  const orderNumber = ctx.q('orderNumber').trim().toLowerCase();
  const ascending = ctx.q('sortOrder', 'Ascending') !== 'Descending';
  const pageSize = 20;
  const page = Math.max(0, ctx.n('page'));
  let orders = ordersOfEvent(event.eventId);
  if (status) orders = orders.filter(o => o.status === status);
  if (orderNumber) orders = orders.filter(o => String(o.orderNumber).toLowerCase().includes(orderNumber));
  orders = orders.sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)) * (ascending ? 1 : -1));
  const items = orders.slice(page * pageSize, page * pageSize + pageSize).map(orderListRow);
  return { items, totalCount: orders.length };
}

/** The row the Booking Orders table reads. */
const orderListRow = (order: Row): Row => ({
  id: order.id,
  publicId: order.publicId,
  orderNumber: order.orderNumber,
  createdAt: order.createdAt,
  numberOfSeats: order.quantity,
  status: order.status,
  user: order.user,
});

/** UserBookingOrderManager.GetByPublicIdForAdmin — the details dialog. */
function getBookingOrder(ctx: Ctx): Row {
  const order = T('userBookingOrders').first(o => o.publicId === ctx.params['bookId']);
  if (!order) throw notFound('Booking order');
  return {
    ...order,
    numberOfSeats: order.quantity,
    pricePerSeat: order.unitPrice,
    vat: order.vatAmount,
    platformCharge: order.serviceChargeAmount,
    discount: order.discountAmount,
    totalCharge: order.payableAmount,
    paymentTransactionId: order.transactionId,
    user: order.user,
    paymentInfo: order.paymentInfo,
  };
}

// ---- booking reports ---------------------------------------------------------

/** BookingReportManager.ExportOrderDetailsAsync — rows for the client-side CSV export. */
function exportBookingOrders(ctx: Ctx): Row[] {
  const eventId = ctx.n('eventId');
  const programId = ctx.n('programId');
  let orders = T('userBookingOrders').rows;
  if (eventId > 0) {
    const event = eventById(eventId);
    if (!event) throw notFound('Event');
    orders = ordersOfEvent(event.eventId);
  } else if (programId > 0) {
    orders = orders.filter(o => Number(o.programId) === programId);
  }
  return orders.map(order => ({
    eventName: order.eventName,
    orderNumber: order.orderNumber,
    orderDate: order.createdAt,
    userSub: order.userId,
    numberOfSeats: order.quantity,
    pricePerSeat: order.unitPrice,
    vat: order.vatAmount,
    serviceCharge: order.serviceChargeAmount,
    discount: order.discountAmount,
    totalCharge: order.payableAmount,
    status: order.status,
    txnIdEtp: order.transactionId,
    paymentMethod: order.paymentGateway === 2 ? 'SSLCommerz' : 'dGePay',
    dGePayPaymentInfo: order.paymentInfo,
  }));
}

/** BookingReportManager.GetBookingMetricstByEventId — the two summary tables beside the orders. */
function getBookingMetrics(ctx: Ctx): Row {
  const event = eventById(ctx.n('eventId'));
  if (!event) throw notFound('Event');
  const orders = ordersOfEvent(event.eventId);
  const tickets = ticketsOfEvent(event.eventId);
  const capacity = onlineCapacityOf(detailsFor(event));
  const reserved = reservationsOf(event.eventId).reduce((total, r) => total + Number(r.netReserved || 0), 0);
  const sold = ticketsOfOrders(successfulOrders(orders)).length;
  const generated = tickets.filter(t => t.status === 'Generated').length;
  const count = (status: string): number => orders.filter(o => o.status === status).length;
  const cancelled = count('Failed') + count('Cancelled');
  const successful = count('Paid') + count('Requested') + count('Generated');
  const total = orders.length || 1;
  return {
    totalCapacity: capacity,
    totalOnlineGeneratedTicket: generated,
    totalSoldTickets: sold,
    totalReservedTickets: reserved,
    availableTickets: Math.max(capacity - sold - reserved, 0),
    totalOrders: orders.length,
    totalPaidOrders: count('Paid'),
    totalPaidOrdersInPercentage: pct(count('Paid'), total),
    totalRequestedOrders: count('Requested'),
    totalRequestedOrdersInPercentage: pct(count('Requested'), total),
    totalGeneratedOrders: count('Generated'),
    totalGeneratedOrdersInPercentage: pct(count('Generated'), total),
    totalCancelledOrders: cancelled,
    totalCancelledOrderInPercentage: pct(cancelled, total),
    totalSuccessfulOrders: successful,
    totalSuccessfulOrdersInPercentage: pct(successful, total),
  };
}

/** One gallery row of the sales/revenue detail reports (EventSalesDetailsReportData). */
function salesRowOfDetail(event: Row, detail: Row): Row {
  const orders = successfulOrders(ordersOfEvent(event.eventId).filter(o => Number(o.blockLevelId) === Number(detail.blockLevelId)));
  const holds = T('seatReservations').where(r => r.eventId === event.eventId && Number(r.blockLevelId ?? r.levelId) === Number(detail.blockLevelId) && (r.action ?? 'Reserved') === 'Reserved');
  const netOf = (r: Row): number => Number(r.numberOfSeats || 0) - (Array.isArray(r.releasedSeats) ? r.releasedSeats.length : 0);
  const reserved = holds.reduce((total, r) => total + netOf(r), 0);
  const foc = holds.filter(r => r.type === 'Complimentary').reduce((total, r) => total + netOf(r), 0);
  const partner = holds.filter(r => r.type === 'Partner');
  const partnerSale = partner.reduce((total, r) => total + netOf(r), 0);
  const partnerTickets = ticketsOfOrders(orders).filter(t => !!t.reservationId);
  const partnerPrint = partnerTickets.filter(t => t.status === 'Generated').length;
  const partnerInHand = partnerTickets.filter(t => t.status === 'Generated' && T('seatReservations').first(r => r.publicId === t.reservationId)?.zipStatus !== 'Zipped').length;
  const capacity = Number(detail.seatingCapacity) || 0;
  const sold = orders.reduce((total, o) => total + Number(o.quantity || 0), 0);
  const onlineCapacity = Math.max(capacity - reserved, 0);
  return {
    eventName: event.name,
    startDateTime: event.startDateTime,
    gallery: detail.galleryName,
    totalCapacity: capacity,
    onlineCapacity,
    onlineCapacityPercentage: pct(onlineCapacity, capacity),
    onlineSold: sold,
    onlineSoldPercentage: pct(sold, capacity),
    remainingOnlineSeats: Math.max(onlineCapacity - sold, 0),
    onlineRevenue: round2(orders.reduce((total, o) => total + Number(o.payableAmount || 0), 0)),
    vat: round2(orders.reduce((total, o) => total + Number(o.vatAmount || 0), 0)),
    totalReserved: reserved,
    reservedPercentage: pct(reserved, capacity),
    foc,
    focPercentage: pct(foc, capacity),
    partnerSale,
    partnerSalePercentage: pct(partnerSale, capacity),
    partnerSalePrint: partnerPrint,
    partnerSalePrintPercentage: pct(partnerPrint, capacity),
    partnerSaleInHand: partnerInHand,
    partnerSaleInHandPercentage: pct(partnerInHand, capacity),
  };
}

const eventsInProgram = (programId: number): Row[] =>
  programId > 0 ? T('events').where(e => Number(e.programId) === programId) : T('events').rows;

/** BookingReportManager.GetEventSalesDetailsReportAsync — per event and gallery. */
function getEventSalesDetails(ctx: Ctx): Row[] {
  const id = ctx.n('id');
  const events = id > 0 ? T('events').rows.filter(e => Number(e.id) === id) : eventsInProgram(ctx.n('programId'));
  return events.filter(e => settingsFor(e)).flatMap(event => detailsFor(event).map(detail => salesRowOfDetail(event, detail)));
}

/** BookingReportManager.GetEventSalesRevenueDetailsReportAsync — the same rows plus revenue and VAT. */
const getEventRevenueDetails = (ctx: Ctx): Row[] => getEventSalesDetails(ctx);

/** BookingReportManager.GetEventSalesSummaryAsync — one row per event. */
function getEventSalesSummary(ctx: Ctx): Row[] {
  const rows = getEventSalesDetails(ctx);
  const perEvent = new Map<string, Row>();
  for (const row of rows) {
    const current = perEvent.get(row.eventName);
    if (!current) {
      perEvent.set(row.eventName, { ...row });
      continue;
    }
    for (const field of ['totalCapacity', 'onlineCapacity', 'onlineSold', 'remainingOnlineSeats']) current[field] += row[field];
    current.onlineCapacityPercentage = pct(current.onlineCapacity, current.totalCapacity);
    current.onlineSoldPercentage = pct(current.onlineSold, current.totalCapacity);
  }
  return [...perEvent.values()];
}

/** BookingReportManager.GetEventRevenueSummaryAsync — one row per event with revenue and VAT. */
function getEventRevenueSummary(ctx: Ctx): Row[] {
  return getEventSalesDetails(ctx).reduce<Row[]>((acc, row) => {
    const current = acc.find(r => r.eventName === row.eventName);
    if (!current) {
      acc.push({
        eventName: row.eventName,
        totalCapacity: row.totalCapacity,
        onlineCapacity: row.onlineCapacity,
        onlineCapacityPercentage: row.onlineCapacityPercentage,
        onlineSold: row.onlineSold,
        onlineSoldPercentage: row.onlineSoldPercentage,
        remainingOnlineSeats: row.remainingOnlineSeats,
        onlineRevenue: row.onlineRevenue,
        vat: row.vat,
      });
      return acc;
    }
    for (const field of ['totalCapacity', 'onlineCapacity', 'onlineSold', 'remainingOnlineSeats', 'onlineRevenue', 'vat']) current[field] += row[field];
    current.onlineCapacityPercentage = pct(current.onlineCapacity, current.totalCapacity);
    current.onlineSoldPercentage = pct(current.onlineSold, current.totalCapacity);
    return acc;
  }, []);
}

/** UserBookingOrderManager.GetAllByEventDateTime — the Day-wise Revenue rows. */
function getRevenueReportList(ctx: Ctx): Row[] {
  const parse = (value: string): Date => {
    const [month, day, year] = value.split(/[/-]/).map(Number);
    return new Date(year, (month || 1) - 1, day || 1, 23, 59, 59);
  };
  const from = parse(ctx.q('startDate'));
  const to = parse(ctx.q('endDate'));
  const eventId = ctx.n('eventId');
  const programId = ctx.n('programId');
  const orders = successfulOrders(T('userBookingOrders').rows).filter(order => {
    const created = new Date(order.createdAt);
    if (created < from || created > to) return false;
    if (eventId > 0) return Number(eventIdOf(order)) === eventId;
    if (programId > 0) return Number(order.programId) === programId;
    return true;
  });
  const rows = new Map<string, Row>();
  for (const order of orders) {
    const event = eventByGuid(order.eventId);
    const key = `${order.eventId}|${dayKey(new Date(order.createdAt))}`;
    const current = rows.get(key) ?? {
      eventName: order.eventName,
      eventDateTime: event?.startDateTime ?? '',
      date: dayKey(new Date(order.createdAt)),
      ticketsSold: 0,
      ticketRevenueWithoutVatCharge: 0,
      vat: 0,
      serviceCharge: 0,
      totalRevenue: 0,
    };
    current.ticketsSold += Number(order.quantity || 0);
    current.ticketRevenueWithoutVatCharge = round2(current.ticketRevenueWithoutVatCharge + Number(order.grossAmount || 0) - Number(order.discountAmount || 0));
    current.vat = round2(current.vat + Number(order.vatAmount || 0));
    current.serviceCharge = round2(current.serviceCharge + Number(order.serviceChargeAmount || 0));
    current.totalRevenue = round2(current.totalRevenue + Number(order.payableAmount || 0));
    rows.set(key, current);
  }
  return [...rows.values()];
}

const eventIdOf = (order: Row): number => Number(eventByGuid(order.eventId)?.id ?? 0);

/** BookingReportManager.GetPaymentDiscrepancyDataAsync — orders where the gateway settled a different amount. */
function getPaymentDiscrepancy(ctx: Ctx): Row[] {
  const programId = ctx.n('programId');
  const eventId = ctx.n('eventId');
  return successfulOrders(T('userBookingOrders').rows)
    .filter(order => {
      if (Number(programId) > 0 && Number(order.programId) !== programId) return false;
      if (Number(eventId) > 0 && Number(eventIdOf(order)) !== eventId) return false;
      return Number(order.paidAmount) !== Number(order.payableAmount);
    })
    .map(order => {
      const event = eventByGuid(order.eventId);
      const gateway = GATEWAY_NAMES[Number(order.paymentGateway)] ?? 'DGePay';
      const diff = round2(Number(order.paidAmount) - Number(order.payableAmount));
      const info = parsePaymentInfo(order.paymentInfo);
      return {
        eventName: order.eventName,
        eventStartDateTime: event?.startDateTime ?? '',
        userId: order.userId,
        orderNumber: order.orderNumber,
        numberOfSeats: order.quantity,
        orderTime: order.createdAt,
        etpTxnId: order.transactionId,
        status: order.status,
        etpChargeAmount: Number(order.payableAmount),
        paymentGateway: gateway,
        gatewayChargedAmount: Number(order.paidAmount),
        overBilling: diff > 0 ? diff : 0,
        underBilling: diff < 0 ? round2(-diff) : 0,
        paymentMethod: info.payment_method ?? 'bKash',
        gatewayMessage: info.message ?? 'Successful',
        gatewayCallbackData: JSON.stringify(info),
      };
    });
}

const parsePaymentInfo = (paymentInfo: string): Row => {
  try {
    return JSON.parse(paymentInfo)?.data ?? {};
  } catch {
    return {};
  }
};

// ---- seat reservation summary (Generate Tickets) -----------------------------

/** SeatReservationManager.GetReservationsSummary — the Reservation List dialog. */
function getSeatReservationSummary(ctx: Ctx): Row[] {
  const event = eventById(ctx.p('eventId'));
  if (!event) throw notFound('Event');
  const levelId = ctx.n('levelId');
  return reservationsOf(event.eventId, levelId > 0 ? levelId : undefined);
}

// ---- ticketing: booking-order-ticket ----------------------------------------

const nextTicketNumbers = (event: Row, count: number): string[] => {
  const settings = settingsFor(event);
  const prefix = String(settings?.ticketNumberPrefix || 'TCK');
  const start = ticketsOfEvent(event.eventId).length;
  return Array.from({ length: count }, (_, i) => ticketNumber(prefix, Number(event.id), start + i + 1));
};

/** TicketManager.GetReservedTickets — tickets of a level grouped by reservation id. */
function getReservedTickets(ctx: Ctx): Row {
  const event = eventById(ctx.n('eventId'));
  if (!event) throw notFound('Event');
  const levelId = ctx.n('levelId');
  const grouped: Record<string, Row[]> = {};
  for (const ticket of ticketsOfEvent(event.eventId).filter(t => !!t.reservationId && Number(t.levelId) === levelId)) {
    const reservation = T('seatReservations').first(r => r.publicId === ticket.reservationId);
    const key = String(reservation?.id ?? 0);
    (grouped[key] = grouped[key] ?? []).push({
      ticketNumber: ticket.ticketNumber,
      action: ticket.action ?? ticket.status,
      ticketType: ticket.ticketType,
      bookingOrderPublicId: ticket.bookingOrderPublicId ?? '',
      seat: ticket.seatNo,
      status: ticket.status,
    });
  }
  return grouped;
}

/** TicketManager.CreateReservationTickets — the Generate button of the Reservation List dialog. */
async function createReservedTickets(ctx: Ctx): Promise<Row> {
  ctx.allow(...TICKET_BUILDERS);
  const event = eventById(ctx.n('eventId'));
  if (!event) throw notFound('Event');
  const requests: Row[] = Array.isArray(ctx.body) ? ctx.body : [];
  const now = isoLocal(new Date());
  for (const request of requests) {
    const reservation = T('seatReservations').get(Number(request?.id));
    if (!reservation) throw notFound('Reservation');
    if (toBool(request.isTest)) {
      // Blank (template) batch: the preview PDF the Download button fetches afterwards.
      reservation.blankTicketPreviewUrl = 'assets/sandbox/ticket-layouts/complimentary-default.pdf';
      continue;
    }
    const seats: string[] = toBool(request.hasSeats) && Array.isArray(request.seats) ? request.seats.map((s: unknown) => String(s).trim()).filter(Boolean) : [];
    const amount = seats.length || Math.max(0, Number(request.amount) || 0);
    if (!amount) continue;
    const type = String(request.ticketType || reservation.type || 'Complimentary');
    const detail = detailsFor(event).find(d => Number(d.blockLevelId) === Number(reservation.blockLevelId ?? reservation.levelId));
    const numbers = nextTicketNumbers(event, amount);
    const reservedSeats: string[] = Array.isArray(reservation.seats) ? reservation.seats : String(reservation.reservedSeats ?? '').split(',').filter(Boolean);
    const used = new Set(ticketsOfEvent(event.eventId).map(t => t.seatNo).filter(Boolean));
    numbers.forEach((ticketNumberValue, index) => {
      const seat = seats[index] ?? reservedSeats.find(candidate => !used.has(candidate)) ?? '';
      if (seat) used.add(seat);
      T('tickets').insert({
        ticketNumber: ticketNumberValue,
        orderId: 0,
        eventId: event.eventId,
        programId: event.programId,
        levelId: reservation.blockLevelId ?? reservation.levelId ?? 0,
        galleryName: detail?.galleryName ?? '',
        blockName: detail?.blockName ?? '',
        levelName: detail?.levelName ?? '',
        price: 0,
        status: 'Generated',
        reservationId: reservation.publicId,
        seatNo: seat,
        isUsed: false,
        checkedAt: null,
        checkedBy: null,
        gateId: null,
        gateName: '',
        createdAt: now,
        action: 'Generated',
        ticketType: type,
        bookingOrderPublicId: '',
      });
    });
    logActivity({ serviceName: 'Ticketing', entityName: 'Tickets', action: 'Reservation tickets generated', entityId: reservation.id, programId: event.programId, details: `${amount} × ${type}`, by: ctx.account?.name });
  }
  return { accepted: true };
}

/** TicketManager.SendReservedTickets — the email dialog of Send & Track. */
function sendReservedTickets(ctx: Ctx): Row {
  ctx.allow(...TICKET_BUILDERS);
  const email = ctx.body?.email ?? {};
  if (!email.recipient) throw badRequest('Recipient email is required.');
  for (const ticketNumberValue of ctx.body?.ticketNumbers ?? []) {
    const ticket = T('tickets').first(t => t.ticketNumber === ticketNumberValue);
    if (ticket) ticket.action = `Emailed: ${email.recipient}`;
  }
  logActivity({ serviceName: 'Ticketing', entityName: 'Tickets', action: 'Tickets emailed', details: `${(ctx.body?.ticketNumbers ?? []).length} tickets to ${email.recipient}`, by: ctx.account?.name });
  return { sent: true };
}

/** TicketManager.RequestMergeTicketsAsync — synchronous in the sandbox. */
function mergeReservedTickets(ctx: Ctx): string {
  ctx.allow(...TICKET_BUILDERS);
  const reservation = T('seatReservations').first(r => r.publicId === ctx.q('reservationId'));
  if (!reservation) throw notFound('Reservation');
  reservation.mergeStatus = 'Merged';
  logActivity({ serviceName: 'Ticketing', entityName: 'Reservation', action: 'Ticket merge completed', entityId: reservation.id, details: reservation.ref, by: ctx.account?.name });
  return 'Pdf merge request accepted.';
}

/** TicketManager.RequestZipTicketsAsync — synchronous in the sandbox. */
function zipReservedTickets(ctx: Ctx): string {
  const reservation = T('seatReservations').first(r => r.publicId === ctx.q('reservationId'));
  if (!reservation) throw notFound('Reservation');
  reservation.zipStatus = 'Zipped';
  logActivity({ serviceName: 'Ticketing', entityName: 'Reservation', action: 'Ticket zip completed', entityId: reservation.id, details: reservation.ref, by: ctx.account?.name });
  return 'Zip request accepted.';
}

/** TicketManager.GetMergedTicketNumberAsync — lastIndex of `<ref>_Merged_PDF_<i>.pdf`. */
function mergedTicketNumber(ctx: Ctx): number {
  ctx.allow(...TICKET_BUILDERS);
  const reservation = T('seatReservations').first(r => r.publicId === ctx.q('reservationId'));
  if (!reservation) throw notFound('Reservation');
  return 0;
}

/** TicketManager.GetZippedTicketNumberAsync — lastIndex of `<ref>_Individual_Zipped_<i>.zip`. */
function zippedTicketNumber(ctx: Ctx): number {
  const reservation = T('seatReservations').first(r => r.publicId === ctx.q('reservationId'));
  if (!reservation) throw notFound('Reservation');
  return 0;
}

// ---- downloads ---------------------------------------------------------------

const isoLocal = (date: Date): string =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}T${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(date.getSeconds(), 2)}`;

const toBool = (value: unknown): boolean => value === true || value === 'true' || value === 1;

/** Last-resort one-page PDF, so downloads are real files even without the sample assets. */
function minimalPdf(title: string): Uint8Array {
  const text = title.replace(/[()\\]/g, ' ');
  const stream = `BT /F1 12 Tf 16 50 Td (${text}) Tj ET`;
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 220 90]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${stream.length}>>stream\n${stream}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj${body}endobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

/** A sample ticket PDF from the portal assets; falls back to a generated page in Node. */
async function ticketPdf(title: string, asset: string): Promise<Uint8Array> {
  try {
    const response = await fetch(asset);
    if (response.ok) return new Uint8Array(await response.arrayBuffer());
  } catch {
    // Node self-check has no dev server: fall through to the generated PDF.
  }
  return minimalPdf(title);
}

async function ticketPdfFor(ticket: Row | undefined, ticketNumberValue: string): Promise<Uint8Array> {
  const asset = ticket?.ticketType === 'Complimentary'
    ? 'assets/sandbox/ticket-layouts/complimentary-default.pdf'
    : ticket?.ticketType === 'Partner'
      ? 'assets/sandbox/ticket-layouts/complimentary-sale.pdf'
      : 'assets/sandbox/ticket-layouts/ticket-default.pdf';
  return ticketPdf(ticketNumberValue, asset);
}

/** Zip the given [name, bytes] entries; Blob works in the browser and in Node 18+. */
async function zipOf(entries: [string, Uint8Array][]): Promise<Blob> {
  const JSZip = (await import('jszip')).default;
  const zip = new JSZip();
  for (const [name, bytes] of entries) zip.file(name, bytes);
  const data = await zip.generateAsync({ type: 'arraybuffer' });
  return new Blob([data], { type: 'application/zip' });
}

/** TicketManager.DownloadZippedTicketsAsync — the selected tickets as a real zip. */
async function downloadReserved(ctx: Ctx): Promise<Blob> {
  ctx.allow(...TICKET_BUILDERS);
  const numbers: string[] = ctx.body?.ticketNumbers ?? [];
  if (!numbers.length) throw badRequest('No tickets selected.');
  const entries: [string, Uint8Array][] = [];
  for (const value of numbers) {
    const ticket = T('tickets').first(t => t.ticketNumber === value);
    const type = ticket?.ticketType ?? 'Online';
    entries.push([`${value}-${type}.pdf`, await ticketPdfFor(ticket, value)]);
  }
  return zipOf(entries);
}

/** TicketManager.DownloadZippedBlankTicketsAsync — the blank template plus its back page. */
async function downloadTestBlankReserved(ctx: Ctx): Promise<Blob> {
  ctx.allow(...TICKET_BUILDERS);
  const ref = String(ctx.body?.ref ?? 'blank');
  const blank = await ticketPdf(`${ref} blank ticket`, 'assets/sandbox/ticket-layouts/complimentary-default.pdf');
  const backside = await ticketPdf(`${ref} back page`, 'assets/sandbox/ticket-layouts/backside.pdf');
  return zipOf([[`${ref}-blank.pdf`, blank], [`${ref}-backside.pdf`, backside]]);
}

/** TicketManager.GetMergedTicketStreamAsync — the reservation's tickets merged into one PDF, zipped. */
async function downloadMerged(ctx: Ctx): Promise<Blob> {
  ctx.allow(...TICKET_BUILDERS);
  const reservation = T('seatReservations').first(r => r.publicId === ctx.q('reservationId'));
  if (!reservation) throw notFound('Reservation');
  const tickets = T('tickets').where(t => t.reservationId === reservation.publicId && t.status === 'Generated');
  if (!tickets.length) throw badRequest('No generated tickets to merge for this reservation.');
  const merged = await ticketPdfFor(tickets[0], tickets[0].ticketNumber);
  return zipOf([[`${reservation.ref}_Merged_PDF_0.pdf`, merged]]);
}

/** Stand-in for the CloudFront files the export buttons link to (`/sandbox-files/...`). */
export async function sandboxFile(path: string): Promise<Blob> {
  const [folder, name] = path.split('/').slice(-2).map(decodeURIComponent);
  const pdfBlob = (bytes: Uint8Array) => new Blob([bytes], { type: 'application/pdf' });
  if (name.includes('_Merged_PDF_') || name.includes('_Individual_Zipped_')) {
    // folder is the reservation's publicId
    const tickets = T('tickets').where(t => t.reservationId === folder && t.status === 'Generated');
    if (name.endsWith('.pdf')) return pdfBlob(await ticketPdfFor(tickets[0], tickets[0]?.ticketNumber ?? name));
    const entries: [string, Uint8Array][] = [];
    for (const t of tickets) entries.push([`${t.ticketNumber}-${t.ticketType}.pdf`, await ticketPdfFor(t, t.ticketNumber)]);
    return zipOf(entries);
  }
  const value = name.slice(0, name.lastIndexOf('-'));
  return pdfBlob(await ticketPdfFor(T('tickets').first(t => t.ticketNumber === value), value));
}

/** TicketManager.GenerateSignedTokenAsync — the CloudFront signed-token stand-in. */
function generateSignedToken(): string {
  return `sandbox-signed-token-${Date.now().toString(36)}`;
}

/** TicketingCookieManager.GetCloudFrontSignedCookie — cookie parts the portal copies into document.cookie. */
function signedCookie(): string {
  return 'CloudFront-Policy=sandbox-policy; CloudFront-Signature=sandbox-signature; CloudFront-Key-Pair-Id=sandbox-key-id';
}

// ---- registration ------------------------------------------------------------

export function registerTicketsReportsRoutes(): void {
  const operator = ROLES.ADMIN_OPERATOR;
  route('admin', 'GET', '/dashboard/get-tile-data', operator, getTileData);
  route('admin', 'GET', '/dashboard/get-event-by-category', operator, getEventByCategory);

  const checkerGates = CHECKER_GATE_ROLES;
  route('admin', 'GET', '/ticket-checker-gate/report/#eventId', checkerGates, getCheckerGateReport);
  route('admin', 'GET', '/ticket-checker-gate/reports/duplicate-entries/details', checkerGates, getDuplicateEntryDetails);
  route('admin', 'GET', '/ticket-checker-gate/reports/duplicate-entries', checkerGates, getDuplicateEntries);
  route('admin', 'GET', '/ticket-checker-gate/export/#eventId', checkerGates, exportCheckerReport);
  route('admin', 'POST', '/ticket-checker-gate/duplicate-tickets/#eventId', checkerGates, getDuplicateTickets);
  route('admin', 'POST', '/ticket-checker-gate/manual-entry-tickets/#eventId', checkerGates, getManualEntryTickets);

  const booking = BACK_OFFICE;
  route('booking', 'GET', '/dashboard/get-ticket-sales-summary', booking, getTicketSalesSummary);
  route('booking', 'GET', '/dashboard/get-upcomming-seven-events', booking, getUpcomingSevenEvents);
  route('booking', 'GET', '/dashboard/get-last-week-seats-sale-amount', booking, getLastWeekSales);
  route('booking', 'GET', '/dashboard/get-last-Month-seats-sale-amount', booking, getLastMonthSales);
  route('booking', 'GET', '/report/admin/export-booking-orders', booking, exportBookingOrders);
  route('booking', 'GET', '/report/admin/booking-metrics', booking, getBookingMetrics);
  route('booking', 'GET', '/report/admin/event-revenue-summary', booking, getEventRevenueSummary);
  route('booking', 'GET', '/report/admin/event-revenue-sales-details', booking, getEventRevenueDetails);
  route('booking', 'GET', '/report/admin/event-sales-details', booking, getEventSalesDetails);
  route('booking', 'GET', '/report/admin/event-sales-summary', booking, getEventSalesSummary);
  route('booking', 'GET', '/report/admin/payment-discrepancy', booking, getPaymentDiscrepancy);
  route('booking', 'GET', '/report/admin/revenue-report-list', booking, getRevenueReportList);
  route('booking', 'GET', '/user-booking-order/admin/list/:eventId', booking, listBookingOrders);
  route('booking', 'GET', '/user-booking-order/admin/:bookId', booking, getBookingOrder);
  route('booking', 'GET', '/seat-reservation/summary/#eventId', booking, getSeatReservationSummary);

  const ticketing = TICKET_SALES;
  route('ticketing', 'POST', '/booking-order-ticket/reserve-ticket', ticketing, createReservedTickets);
  route('ticketing', 'GET', '/booking-order-ticket/reserve-ticket', ticketing, getReservedTickets);
  route('ticketing', 'POST', '/booking-order-ticket/download-reserved', ticketing, downloadReserved);
  route('ticketing', 'POST', '/booking-order-ticket/download-test-blank-reserved', ticketing, downloadTestBlankReserved);
  route('ticketing', 'POST', '/booking-order-ticket/send-reserved', ticketing, sendReservedTickets);
  route('ticketing', 'GET', '/booking-order-ticket/merge-reserved', ticketing, mergeReservedTickets);
  route('ticketing', 'GET', '/booking-order-ticket/download-merged', ticketing, downloadMerged);
  route('ticketing', 'GET', '/booking-order-ticket/merged-ticket-number', ticketing, mergedTicketNumber);
  route('ticketing', 'GET', '/booking-order-ticket/zip-reserved', ticketing, zipReservedTickets);
  route('ticketing', 'GET', '/booking-order-ticket/zipped-ticket-number', ticketing, zippedTicketNumber);
  route('ticketing', 'POST', '/booking-order-ticket/generate-signed-token', ticketing, generateSignedToken);
  route('ticketing', 'GET', '/booking-order-ticket/signed-cookie', ticketing, signedCookie);
}
