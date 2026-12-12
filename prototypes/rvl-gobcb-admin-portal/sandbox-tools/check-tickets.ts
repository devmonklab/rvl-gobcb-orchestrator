// GOBCB sandbox — self-check for dashboards, Generate Tickets and the reports.
// SANDBOX-ONLY tool. Run with: node sandbox-tools/selfcheck.mjs tickets
//
// The events seed belongs to another work group and may be a stub while this runs,
// so the check plants its own tiny fixture (venue levels, three events with prices,
// settings and entry gates) straight into the tables, then runs seedBookings on top
// and asserts every page-facing number against sums over those rows.

import { api, boot, counts, ok, routes, summary } from './harness';
import { db } from '../src/app/sandbox/db';
import { seedBookings } from '../src/app/sandbox/seed/bookings';
import { eventStatus } from '../src/app/sandbox/rules/events';

const SUCCESSFUL = ['Paid', 'Requested', 'Generated'];
const orders = (): any[] => db.table('userBookingOrders').rows;
const tickets = (): any[] => db.table('tickets').rows;
const scans = (): any[] => db.table('checkedTickets').rows;
const successfulOrders = (rows: any[]): any[] => rows.filter(o => SUCCESSFUL.includes(o.status));
const sum = (rows: any[], field: string): number => rows.reduce((total, row) => total + Number(row[field] || 0), 0);
const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;

const GUID_A = 'a0000001-0000-0000-0000-000000000001';
const GUID_B = 'a0000001-0000-0000-0000-000000000002';
const GUID_C = 'a0000001-0000-0000-0000-000000000003';

/** Plant a small venue + three events (upcoming, live, past) with prices and settings. */
function plantFixture(): void {
  const now = new Date();
  const iso = (date: Date): string => date.toISOString().slice(0, 19);
  db.table('venues').insert({ id: 90, name: 'Check Stadium', shortName: 'CHK', location: 'Dhaka', type: 'Stadium', svgMapImage: '', totalCapacity: 120, createdAt: iso(now), updatedAt: iso(now) });
  db.table('venueGalleries').insert({ id: 900, venueId: 90, name: 'Main Gallery', svgKey: 'main', seatType: '', ticketColor: '#123456', isSeatMapped: true, isSellable: true, isActive: true, sortOrder: 0 });
  db.table('galleryBlocks').insert({ id: 910, venueId: 90, venueGalleryId: 900, name: 'West', svgKey: 'west', isSeatMapped: true, isSellable: true, isActive: true, sortOrder: 0 });
  const seats = Array.from({ length: 40 }, (_, i) => `A${i + 1}`).join(',');
  db.table('blockLevels').insert({ id: 920, venueId: 90, venueGalleryId: 900, galleryBlockId: 910, name: 'Lower', svgKey: 'lower', seatingCapacity: 40, hasSeats: true, seats, isSeatMapped: true, isSellable: true, isActive: true, sortOrder: 0 });
  db.table('blockLevels').insert({ id: 921, venueId: 90, venueGalleryId: 900, galleryBlockId: 910, name: 'Upper', svgKey: 'upper', seatingCapacity: 80, hasSeats: false, seats: null, isSeatMapped: true, isSellable: true, isActive: true, sortOrder: 1 });
  for (const levelId of [920, 921]) {
    db.table('entryGates').insert({ venueId: 90, venueGalleryId: 900, galleryBlockId: 910, blockLevelId: levelId, name: `Gate ${levelId} Entry 1`, isActive: true });
    db.table('entryGates').insert({ venueId: 90, venueGalleryId: 900, galleryBlockId: 910, blockLevelId: levelId, name: `Gate ${levelId} Entry 2`, isActive: false });
  }

  const events = [
    { id: 901, eventId: GUID_A, name: 'Check ODI', startDateTime: '2027-01-22T13:00:00', endDateTime: '2027-01-22T22:00:00', prefix: 'CHKA', prices: [1500, 800] },
    { id: 902, eventId: GUID_B, name: 'Check BPL Live', startDateTime: iso(new Date(now.getTime() - 3 * 3600_000)), endDateTime: iso(new Date(now.getTime() + 5 * 3600_000)), prefix: 'CHKB', prices: [1200, 700] },
    { id: 903, eventId: GUID_C, name: 'Check Past Test', startDateTime: iso(new Date(now.getTime() - 10 * 86_400_000)), endDateTime: iso(new Date(now.getTime() - 9 * 86_400_000)), prefix: 'CHKC', prices: [1000, 600] },
  ];
  for (const [index, event] of events.entries()) {
    db.table('events').insert({
      id: event.id,
      eventId: event.eventId,
      programId: 1,
      venueId: 90,
      name: event.name,
      startDateTime: event.startDateTime,
      endDateTime: event.endDateTime,
      eventCoverImage: '',
      minimumPrice: event.prices[1],
      isPublished: true,
      isActive: true,
      isVatInclusive: false,
      createdAt: iso(now),
      updatedAt: iso(now),
      segments: [],
    });
    db.table('eventSettings').insert({
      id: event.id,
      eventId: event.eventId,
      programId: 1,
      paymentGateway: 2,
      limitedAvailabilityThreshold: 100,
      allowableMaximumOrderPerUser: 4,
      allowableMaximumSeatPerOrder: 4,
      ticketSellingStartFromHour: 240,
      ticketSellingStopFromHour: 6,
      ticketAvailableFromHour: 48,
      ticketNumberPrefix: event.prefix,
      vat: 15,
      isVatPercentage: true,
      serviceCharge: 5,
      isServiceChargePercentage: true,
      isVatInclusive: false,
    });
    event.prices.forEach((price, levelIndex) => {
      db.table('eventVenueDetails').insert({
        id: event.id * 10 + levelIndex,
        eventId: event.eventId,
        venueId: 90,
        venueGalleryId: 900,
        galleryBlockId: 910,
        blockLevelId: levelIndex === 0 ? 920 : 921,
        pricePerSeat: price,
        seatingCapacity: levelIndex === 0 ? 40 : 80,
        galleryName: 'Main Gallery',
        blockName: 'West',
        levelName: levelIndex === 0 ? 'Lower' : 'Upper',
      });
    });
    void index;
  }
}

export default async function (): Promise<void> {
  boot();
  plantFixture();
  seedBookings(db);

  const orderRows = orders();
  const ticketRows = tickets();
  const scanRows = scans();
  ok('seed produced orders, tickets and gate scans', orderRows.length > 50 && ticketRows.length > 100 && scanRows.length > 20, counts());

  // -- row shapes ------------------------------------------------------------------
  const orderKeys = ['id', 'orderNumber', 'eventId', 'programId', 'venueId', 'blockLevelId', 'userId', 'customerName', 'customerPhone', 'quantity', 'unitPrice', 'grossAmount', 'discountAmount', 'vatAmount', 'serviceChargeAmount', 'payableAmount', 'status', 'paymentGateway', 'transactionId', 'paidAmount', 'createdAt'];
  const ticketKeys = ['id', 'ticketNumber', 'orderId', 'eventId', 'programId', 'levelId', 'galleryName', 'blockName', 'levelName', 'price', 'status', 'reservationId', 'seatNo', 'isUsed', 'checkedAt', 'checkedBy', 'gateId', 'gateName', 'createdAt'];
  ok('booking orders carry every shapes.ts field', orderRows.every(o => orderKeys.every(key => o[key] !== undefined)), orderRows[0]);
  ok('tickets carry every shapes.ts field', ticketRows.every(t => ticketKeys.every(key => key in t)), ticketRows[0]);
  ok('order amounts are self-consistent (gross - discount + charges = payable)',
    orderRows.every(o => round2(o.grossAmount - o.discountAmount + (o.vatAmount || 0) + (o.serviceChargeAmount || 0)) === o.payableAmount || o.status === 'Pending'),
    orderRows.find(o => round2(o.grossAmount - o.discountAmount + (o.vatAmount || 0) + (o.serviceChargeAmount || 0)) !== o.payableAmount));
  ok('customer phones are +880 numbers with Bangladeshi names', orderRows.every(o => /^\+8801\d{9}$/.test(o.customerPhone) && o.customerName.length > 3), orderRows.slice(0, 5).map(o => [o.customerName, o.customerPhone]));
  ok('payment gateways are DgePay (1) and SSLCommerz (2) with transaction ids', orderRows.every(o => [1, 2].includes(o.paymentGateway) && o.transactionId.length >= 8), null);
  ok('all order statuses are real booking statuses', orderRows.every(o => ['Pending', 'Failed', 'Paid', 'Cancelled', 'Requested', 'Generated'].includes(o.status)), [...new Set(orderRows.map(o => o.status))]);
  ok('seed includes failed, cancelled, pending, requested and generated orders', ['Failed', 'Cancelled', 'Pending', 'Requested', 'Generated'].every(status => orderRows.some(o => o.status === status)), [...new Set(orderRows.map(o => o.status))]);
  const discrepancies = successfulOrders(orderRows).filter(o => Number(o.paidAmount) !== Number(o.payableAmount));
  ok('a few settled orders differ from the billed amount (payment discrepancies)', discrepancies.length >= 3, discrepancies.length);
  ok('ticket numbers follow <prefix><eventSeq>-<6 digits>', ticketRows.every(t => /^[A-Z]{3,4}\d+-\d{6}$/.test(t.ticketNumber)), ticketRows[0]?.ticketNumber);
  ok('seat-mapped level tickets carry seat labels', ticketRows.filter(t => t.levelId === 920 && !t.reservationId).every(t => /^A\d+$/.test(t.seatNo)), ticketRows.filter(t => t.levelId === 920).slice(0, 3).map(t => t.seatNo));
  const reservationTickets = ticketRows.filter(t => t.reservationId);
  ok('complimentary/partner tickets link to seatReservations.publicId', reservationTickets.length > 0 && reservationTickets.every(t => db.table('seatReservations').some(r => r.publicId === t.reservationId)), reservationTickets.length);

  // -- admin dashboard -------------------------------------------------------------
  const tile = await api('GET', '/admin/api/v1/dashboard/get-tile-data?programId=0');
  const openIssues = db.table('userIssues') ? db.table('userIssues').rows.filter(i => i.status !== 'Resolved').length : 0;
  ok('get-tile-data counts events and unresolved issues', tile.status === 200 && tile.data.totalEvents === db.table('events').rows.length && tile.data.unResolveIssue === openIssues, tile.data);
  ok('get-tile-data is admin/ticket_operator only', (await api('GET', '/admin/api/v1/dashboard/get-tile-data', undefined, ['event_manager'])).status === 403);

  const category = await api('GET', '/admin/api/v1/dashboard/get-event-by-category');
  const now = new Date();
  const expected = { totalUpcoming: 0, totalPast: 0, totalRunning: 0 };
  for (const event of db.table('events').rows) expected[eventStatus(event, now) === 'Upcoming' ? 'totalUpcoming' : eventStatus(event, now) === 'Past' ? 'totalPast' : 'totalRunning'] += 1;
  ok('get-event-by-category matches eventStatus over the events table', category.status === 200 && JSON.stringify(category.data) === JSON.stringify(expected), { got: category.data, expected });

  // -- booking dashboard -----------------------------------------------------------
  const summaryData = await api('GET', '/booking/api/v1/dashboard/get-ticket-sales-summary?programId=0');
  const paidOrders = successfulOrders(orderRows);
  const paidTicketCount = ticketRows.filter(t => paidOrders.some(o => o.id === t.orderId)).length;
  ok('ticket sales summary equals sums over the seed', summaryData.status === 200 && summaryData.data.numberOfTotalTicketSale === paidTicketCount && summaryData.data.amountOfTotalTicketSale === round2(sum(paidOrders, 'payableAmount')), { got: summaryData.data, tickets: paidTicketCount, amount: round2(sum(paidOrders, 'payableAmount')) });
  const programSummary = await api('GET', '/booking/api/v1/dashboard/get-ticket-sales-summary?programId=1');
  const programOrders = successfulOrders(orderRows.filter(o => Number(o.programId) === 1));
  ok('ticket sales summary filters by program', programSummary.data.numberOfTotalTicketSale === ticketRows.filter(t => programOrders.some(o => o.id === t.orderId)).length, programSummary.data);

  const upcoming = await api('GET', '/booking/api/v1/dashboard/get-upcomming-seven-events?programId=0');
  const notPast = db.table('events').rows.filter(e => new Date(e.endDateTime) >= now).sort((a, b) => String(a.startDateTime).localeCompare(String(b.startDateTime)));
  const expectedSales = notPast.map(e => ticketRows.filter(t => t.eventId === e.eventId && paidOrders.some(o => o.id === t.orderId)).length);
  ok('upcoming-events chart has Sales/Capacity/Remaining datasets', upcoming.status === 200 && upcoming.data.datasets.length === 3 && upcoming.data.datasets.map((d: any) => d.label).join() === 'Sales,Capacity,Remaining', upcoming.data.datasets?.map((d: any) => d.label));
  ok('upcoming-events chart covers the not-yet-ended events with the sold counts', JSON.stringify(upcoming.data.labels) === JSON.stringify(notPast.map(e => e.name)) && JSON.stringify(upcoming.data.datasets[0].data) === JSON.stringify(expectedSales), { labels: upcoming.data.labels, sales: upcoming.data.datasets[0].data, expected: expectedSales });
  const capacity = notPast.map(e => sum(db.table('eventVenueDetails').rows.filter(d => d.eventId === e.eventId), 'seatingCapacity'));
  ok('upcoming-events chart capacity is the sum of the level capacities', JSON.stringify(upcoming.data.datasets[1].data) === JSON.stringify(capacity), { got: upcoming.data.datasets[1].data, expected: capacity });

  const week = await api('GET', '/booking/api/v1/dashboard/get-last-week-seats-sale-amount');
  const weekFrom = new Date(); weekFrom.setHours(0, 0, 0, 0); weekFrom.setDate(weekFrom.getDate() - 6);
  const weekOrders = paidOrders.filter(o => new Date(o.createdAt) >= weekFrom);
  ok('last-week chart sums the payable amounts of the week', week.status === 200 && week.data.datasets.length === 1 && week.data.datasets[0].data.reduce((a: number, b: number) => a + b, 0) === round2(sum(weekOrders, 'payableAmount')), { got: week.data.datasets[0]?.data, expected: round2(sum(weekOrders, 'payableAmount')) });
  const month = await api('GET', '/booking/api/v1/dashboard/get-last-Month-seats-sale-amount');
  ok('last-month chart has 30 buckets and covers the week total', month.status === 200 && month.data.datasets[0].data.length === 30 && month.data.datasets[0].data.reduce((a: number, b: number) => a + b, 0) >= week.data.datasets[0].data.reduce((a: number, b: number) => a + b, 0), month.data.labels?.length);

  // -- booking orders page ---------------------------------------------------------
  const list = await api('GET', `/booking/api/v1/user-booking-order/admin/list/${GUID_A}?page=0&status=&orderNumber=&sortOrder=Descending`);
  const ordersA = orderRows.filter(o => o.eventId === GUID_A);
  ok('booking order list pages the event orders', list.status === 200 && list.data.totalCount === ordersA.length && list.data.items.length === Math.min(20, ordersA.length), { got: list.data.totalCount, expected: ordersA.length });
  ok('list rows carry publicId, user and createdAt', list.data.items.every((i: any) => i.publicId && i.user?.name && i.createdAt
    && i.numberOfSeats === orderRows.find(o => o.publicId === i.publicId)?.quantity), list.data.items[0]);
  const paidList = await api('GET', `/booking/api/v1/user-booking-order/admin/list/${GUID_A}?page=0&status=Paid&orderNumber=&sortOrder=Ascending`);
  ok('status filter returns only that status in ascending order', paidList.data.items.every((i: any) => i.status === 'Paid')
    && JSON.stringify(paidList.data.items.map((i: any) => i.createdAt)) === JSON.stringify([...paidList.data.items.map((i: any) => i.createdAt)].sort()), paidList.data.totalCount);
  const needle = ordersA[0].orderNumber.slice(0, 8);
  const searchList = await api('GET', `/booking/api/v1/user-booking-order/admin/list/${GUID_A}?page=0&status=&orderNumber=${needle}&sortOrder=Ascending`);
  ok('order number search narrows the list', searchList.data.totalCount > 0 && searchList.data.items.every((i: any) => i.orderNumber.startsWith(needle)), { needle, found: searchList.data.totalCount });
  ok('booking order endpoints are open to every back-office role', (await api('GET', `/booking/api/v1/user-booking-order/admin/list/${GUID_A}`, undefined, ['customer_support'])).status === 200);

  const details = await api('GET', `/booking/api/v1/user-booking-order/admin/${list.data.items[0].publicId}`);
  const detailsSource = orderRows.find(o => o.publicId === list.data.items[0].publicId);
  ok('booking order details expose the dialog fields', details.status === 200 && details.data.eventName === detailsSource.eventName && details.data.user?.email && details.data.user?.verification_id && details.data.totalCharge === detailsSource.payableAmount && details.data.paymentTransactionId === detailsSource.transactionId, details.data);
  const parsedInfo = JSON.parse(details.data.paymentInfo)?.data;
  ok('paymentInfo is the JSON payload the dialog reads', !!parsedInfo && parsedInfo.amount > 0 && !!parsedInfo.payment_method && !!parsedInfo.unique_txn_id, parsedInfo);
  ok('unknown booking id 404s', (await api('GET', '/booking/api/v1/user-booking-order/admin/no-such-id')).status === 404);

  // -- booking reports -------------------------------------------------------------
  const metrics = await api('GET', '/booking/api/v1/report/admin/booking-metrics?eventId=901');
  const ticketsA = ticketRows.filter(t => t.eventId === GUID_A);
  const reservationsA = db.table('seatReservations').rows.filter(r => r.eventId === GUID_A);
  const reservedA = reservationsA.reduce((total, r) => total + Number(r.numberOfSeats || 0), 0);
  const expectedMetrics = {
    totalCapacity: 120,
    totalSoldTickets: ticketsA.filter(t => paidOrders.some(o => o.id === t.orderId)).length,
    totalReservedTickets: reservedA,
    totalOrders: ordersA.length,
    totalPaidOrders: ordersA.filter(o => o.status === 'Paid').length,
    totalCancelledOrders: ordersA.filter(o => o.status === 'Failed' || o.status === 'Cancelled').length,
    totalSuccessfulOrders: ordersA.filter(o => SUCCESSFUL.includes(o.status)).length,
  };
  ok('booking metrics match the seeded sums', metrics.status === 200
    && metrics.data.totalCapacity === expectedMetrics.totalCapacity
    && metrics.data.totalSoldTickets === expectedMetrics.totalSoldTickets
    && metrics.data.totalReservedTickets === expectedMetrics.totalReservedTickets
    && metrics.data.availableTickets === Math.max(120 - expectedMetrics.totalSoldTickets - reservedA, 0)
    && metrics.data.totalOrders === expectedMetrics.totalOrders
    && metrics.data.totalPaidOrders === expectedMetrics.totalPaidOrders
    && metrics.data.totalCancelledOrders === expectedMetrics.totalCancelledOrders
    && metrics.data.totalSuccessfulOrders === expectedMetrics.totalSuccessfulOrders
    && metrics.data.totalGeneratedOrders === ordersA.filter(o => o.status === 'Generated').length,
    { got: metrics.data, expected: expectedMetrics });

  const exportRows = await api('GET', '/booking/api/v1/report/admin/export-booking-orders?eventId=901');
  ok('booking order export covers every order of the event', exportRows.status === 200 && exportRows.data.length === ordersA.length, { got: exportRows.data?.length, expected: ordersA.length });
  ok('export rows carry the CSV fields', exportRows.data.every((r: any) => r.eventName && r.orderNumber && r.orderDate && r.userSub && typeof r.totalCharge === 'number' && r.txnIdEtp && ['dGePay', 'SSLCommerz'].includes(r.paymentMethod)), exportRows.data[0]);
  ok('export works program-wide without an event', (await api('GET', '/booking/api/v1/report/admin/export-booking-orders?programId=1')).data.length === orderRows.filter(o => Number(o.programId) === 1).length);

  const discrepancy = await api('GET', '/booking/api/v1/report/admin/payment-discrepancy?programId=0');
  ok('payment discrepancy lists exactly the mis-settled orders', discrepancy.status === 200 && discrepancy.data.length === discrepancies.length, { got: discrepancy.data?.length, expected: discrepancies.length });
  const diffRow = discrepancy.data[0];
  const diffSource = discrepancies.find(o => o.orderNumber === diffRow.orderNumber);
  const diff = round2(diffSource.paidAmount - diffSource.payableAmount);
  ok('discrepancy rows split over/under billing', diffRow.gatewayChargedAmount === diffSource.paidAmount && diffRow.etpChargeAmount === diffSource.payableAmount && diffRow.overBilling === (diff > 0 ? diff : 0) && diffRow.underBilling === (diff < 0 ? round2(-diff) : 0) && ['DGePay', 'SSLCommerz'].includes(diffRow.paymentGateway), diffRow);
  ok('discrepancy filters by event', (await api('GET', `/booking/api/v1/report/admin/payment-discrepancy?eventId=901`)).data.length === discrepancies.filter(o => o.eventId === GUID_A).length);

  const day = await api('GET', '/booking/api/v1/report/admin/revenue-report-list?startDate=01/01/2026&endDate=12/31/2027&eventId=0&programId=0');
  ok('day-wise revenue aggregates per event day', day.status === 200 && day.data.length > 0 && day.data.reduce((t: number, r: any) => t + r.totalRevenue, 0) === round2(sum(paidOrders, 'payableAmount')), { rows: day.data.length, total: day.data.reduce((t: number, r: any) => t + r.totalRevenue, 0), expected: round2(sum(paidOrders, 'payableAmount')) });
  const sampleDay = day.data[0];
  const dayOrders = paidOrders.filter(o => o.eventName === sampleDay.eventName && o.createdAt.slice(0, 10) === sampleDay.date);
  ok('one revenue row equals its orders (sold, net, vat, charge, total)',
    sampleDay.ticketsSold === sum(dayOrders, 'quantity')
    && sampleDay.ticketRevenueWithoutVatCharge === round2(sum(dayOrders, 'grossAmount') - sum(dayOrders, 'discountAmount'))
    && sampleDay.vat === round2(sum(dayOrders, 'vatAmount'))
    && sampleDay.serviceCharge === round2(sum(dayOrders, 'serviceChargeAmount'))
    && sampleDay.totalRevenue === round2(sum(dayOrders, 'payableAmount')), { row: sampleDay, orders: dayOrders.length });

  const salesDetails = await api('GET', '/booking/api/v1/report/admin/event-sales-details?id=901');
  const lower = salesDetails.data.find((r: any) => r.levelName?.includes('Lower') || r.gallery === 'Main Gallery');
  const lowerOrdersA = successfulOrders(ordersA.filter(o => Number(o.blockLevelId) === 920));
  ok('event sales details return one row per gallery', salesDetails.status === 200 && salesDetails.data.length === 2, salesDetails.data?.map((r: any) => r.gallery));
  ok('sales detail row equals the level sums', lower && lower.onlineSold === sum(lowerOrdersA, 'quantity') && lower.totalCapacity === 40 && lower.remainingOnlineSeats === Math.max(40 - sum(lowerOrdersA, 'quantity') - reservationsA.filter(r => Number(r.blockLevelId) === 920).reduce((t, r) => t + Number(r.numberOfSeats || 0), 0), 0), lower);

  const revenueDetails = await api('GET', '/booking/api/v1/report/admin/event-revenue-sales-details?id=901');
  const revenueLower = revenueDetails.data[0];
  ok('revenue detail rows add onlineRevenue and vat', revenueDetails.status === 200 && revenueDetails.data.length === 2 && typeof revenueLower.onlineRevenue === 'number' && typeof revenueLower.vat === 'number' && revenueLower.vat === round2(sum(successfulOrders(ordersA.filter(o => Number(o.blockLevelId) === 920)), 'vatAmount')), revenueLower);
  const revTotal = revenueDetails.data.reduce((t: number, r: any) => t + r.onlineRevenue, 0);
  ok('event revenue details total equals the event payable sum', revTotal === round2(sum(successfulOrders(ordersA), 'payableAmount')), { got: revTotal, expected: round2(sum(successfulOrders(ordersA), 'payableAmount')) });

  const salesSummary = await api('GET', '/booking/api/v1/report/admin/event-sales-summary?programId=0');
  ok('sales summary has one row per event', salesSummary.status === 200 && salesSummary.data.length === db.table('events').rows.length && salesSummary.data.every((r: any) => r.eventName && typeof r.totalCapacity === 'number' && typeof r.onlineSold === 'number' && typeof r.remainingOnlineSeats === 'number'), salesSummary.data.map((r: any) => r.eventName));
  const revenueSummary = await api('GET', '/booking/api/v1/report/admin/event-revenue-summary?programId=1');
  const programPaidOrders = paidOrders.filter(o => Number(o.programId) === 1);
  ok('revenue summary totals equal the seeded payable/vat sums', revenueSummary.status === 200 && round2(revenueSummary.data.reduce((t: number, r: any) => t + r.onlineRevenue, 0)) === round2(sum(programPaidOrders, 'payableAmount')) && round2(revenueSummary.data.reduce((t: number, r: any) => t + r.vat, 0)) === round2(sum(programPaidOrders, 'vatAmount')), revenueSummary.data);

  // -- seat reservation summary + ticket flow --------------------------------------
  const summaryA = await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=920');
  const reservationA = db.table('seatReservations').rows.find(r => r.eventId === GUID_A && Number(r.blockLevelId) === 920);
  const genA = ticketRows.filter(t => t.reservationId === reservationA.publicId && t.status === 'Generated');
  ok('reservation summary returns the level holds', summaryA.status === 200 && summaryA.data.length === 1 && summaryA.data[0].publicId === reservationA.publicId && summaryA.data[0].ref === reservationA.ref, summaryA.data);
  ok('summary counts generated/requested tickets and remaining seats', summaryA.data[0].netReserved === reservationA.numberOfSeats && summaryA.data[0].ticketGeneratedCount === genA.length && summaryA.data[0].reservedSeats.split(',').length === reservationA.numberOfSeats, summaryA.data[0]);
  const partnerA = await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=921');
  ok('partner reservation ships merged and zipped for the export buttons', partnerA.data[0].mergeStatus === 'Merged' && partnerA.data[0].zipStatus === 'Zipped' && partnerA.data[0].netReserved === partnerA.data[0].ticketGeneratedCount, partnerA.data[0]);
  ok('unknown event 404s', (await api('GET', '/booking/api/v1/seat-reservation/summary/999')).status === 404);

  const ticketList = await api('GET', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920');
  const ticketListKeys = Object.keys(ticketList.data);
  ok('reserved tickets are grouped by reservation id', ticketList.status === 200 && ticketListKeys.length >= 1 && ticketListKeys.every(key => Number(key) > 0), ticketListKeys);
  const grouped = ticketList.data[ticketListKeys[0]];
  ok('ticket rows carry ticketNumber/action/ticketType for the dialog', grouped.every((t: any) => /^CHKA\d+-\d{6}$/.test(t.ticketNumber) && !!t.action && !!t.ticketType), grouped[0]);

  const before = (await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=920')).data[0];
  const generate = await api('POST', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920',
    [{ id: reservationA.id, amount: 2, hasSeats: false, seats: [], ticketType: 'Complimentary', isTest: false }]);
  const after = (await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=920')).data[0];
  const freeSeatsBefore = before.reservedSeats.split(',').filter(seat => !before.generatedSeats.split(',').includes(seat));
  ok('generate adds two tickets to the reservation', generate.status === 200 && after.ticketGeneratedCount === before.ticketGeneratedCount + 2, { before: before.ticketGeneratedCount, after: after.ticketGeneratedCount });
  const afterTickets = (await api('GET', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920')).data;
  const newTickets = Object.values(afterTickets).flat().filter((t: any) => freeSeatsBefore.includes(t.seat));
  ok('the new tickets take the reservation seats', newTickets.length >= 2 && newTickets.every((t: any) => t.ticketType === 'Complimentary'), newTickets);
  ok('ticket_operator is rejected on generate (403)', (await api('POST', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920', [{ id: reservationA.id, amount: 1, hasSeats: false, seats: [], ticketType: 'Complimentary', isTest: false }], ['ticket_operator'])).status === 403);
  ok('customer support never reaches the ticketing service', (await api('GET', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920', undefined, ['customer_support'])).status === 403);

  const blank = await api('POST', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920', [{ id: reservationA.id, amount: 0, hasSeats: false, seats: [], ticketType: 'Complimentary', isTest: true }]);
  const blankSummary = (await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=920')).data[0];
  ok('blank (test) batch sets the preview URL for the Download button', blank.status === 200 && blankSummary.blankTicketPreviewUrl.includes('ticket-layouts'), blankSummary.blankTicketPreviewUrl);

  const someNumbers = Object.values((await api('GET', '/ticketing/api/v1/booking-order-ticket/reserve-ticket?eventId=901&levelId=920')).data).flat().slice(0, 3).map((t: any) => t.ticketNumber);
  const download = await api('POST', '/ticketing/api/v1/booking-order-ticket/download-reserved?signedToken=tok', { ticketNumbers: someNumbers, fileName: 'check', email: { recipient: '', subject: '', body: '' } });
  ok('download-reserved returns a real zip blob', download.status === 200 && download.data instanceof Blob && download.data.size > 500, { type: (download.data as Blob)?.constructor?.name, size: (download.data as Blob)?.size });
  ok('ticket_operator is rejected on download-reserved (403)', (await api('POST', '/ticketing/api/v1/booking-order-ticket/download-reserved?signedToken=tok', { ticketNumbers: someNumbers }, ['ticket_operator'])).status === 403);

  const blankDownload = await api('POST', '/ticketing/api/v1/booking-order-ticket/download-test-blank-reserved?signedToken=tok', { fileUrl: 'assets/sandbox/ticket-layouts/complimentary-default.pdf', ref: 'RES-01' });
  ok('download-test-blank-reserved returns a zip blob', blankDownload.status === 200 && blankDownload.data instanceof Blob && blankDownload.data.size > 500, blankDownload.data?.size);
  ok('ticket_operator is rejected on blank download (403)', (await api('POST', '/ticketing/api/v1/booking-order-ticket/download-test-blank-reserved?signedToken=tok', { fileUrl: '', ref: 'X' }, ['ticket_operator'])).status === 403);

  const send = await api('POST', '/ticketing/api/v1/booking-order-ticket/send-reserved', { ticketNumbers: [someNumbers[0]], fileName: 'check', email: { recipient: 'partner@example.com', subject: 'Tickets', body: 'Please find the tickets attached.' } });
  const sentTicket = db.table('tickets').rows.find(t => t.ticketNumber === someNumbers[0]);
  ok('send-reserved marks the tickets as emailed', send.status === 200 && String(sentTicket.action).startsWith('Emailed: partner@example.com'), sentTicket.action);
  ok('ticket_operator is rejected on send (403)', (await api('POST', '/ticketing/api/v1/booking-order-ticket/send-reserved', { ticketNumbers: someNumbers, email: { recipient: 'x@y.z' } }, ['ticket_operator'])).status === 403);

  const mergeTarget = db.table('seatReservations').rows.find(r => r.eventId === GUID_B && Number(r.blockLevelId) === 921);
  const mergeAgain = await api('GET', `/ticketing/api/v1/booking-order-ticket/merge-reserved?reservationId=${mergeTarget.publicId}`);
  ok('merge-reserved completes the merge', mergeAgain.status === 200 && (await api('GET', '/booking/api/v1/seat-reservation/summary/902?levelId=921')).data[0].mergeStatus === 'Merged', mergeAgain);
  ok('ticket_operator is rejected on merge (403)', (await api('GET', `/ticketing/api/v1/booking-order-ticket/merge-reserved?reservationId=${mergeTarget.publicId}`, undefined, ['ticket_operator'])).status === 403);
  const mergedNumber = await api('GET', `/ticketing/api/v1/booking-order-ticket/merged-ticket-number?reservationId=${mergeTarget.publicId}`);
  ok('merged-ticket-number answers the file index', mergedNumber.status === 200 && typeof mergedNumber.data === 'number', mergedNumber.data);
  ok('ticket_operator is rejected on merged-ticket-number (403)', (await api('GET', `/ticketing/api/v1/booking-order-ticket/merged-ticket-number?reservationId=${mergeTarget.publicId}`, undefined, ['ticket_operator'])).status === 403);
  const mergedDownload = await api('GET', `/ticketing/api/v1/booking-order-ticket/download-merged?reservationId=${mergeTarget.publicId}&signedToken=tok`);
  ok('download-merged returns a zip blob', mergedDownload.status === 200 && mergedDownload.data instanceof Blob && mergedDownload.data.size > 500, mergedDownload.data?.size);
  ok('ticket_operator is rejected on download-merged (403)', (await api('GET', `/ticketing/api/v1/booking-order-ticket/download-merged?reservationId=${mergeTarget.publicId}&signedToken=tok`, undefined, ['ticket_operator'])).status === 403);

  const zipTarget = db.table('seatReservations').rows.find(r => r.eventId === GUID_A && Number(r.blockLevelId) === 920);
  const zipOp = await api('GET', `/ticketing/api/v1/booking-order-ticket/zip-reserved?reservationId=${zipTarget.publicId}`, undefined, ['ticket_operator']);
  ok('zip-reserved is allowed for ticket_operator and flips zipStatus', zipOp.status === 200 && (await api('GET', '/booking/api/v1/seat-reservation/summary/901?levelId=920')).data[0].zipStatus === 'Zipped', zipOp.data);
  const zippedNumber = await api('GET', `/ticketing/api/v1/booking-order-ticket/zipped-ticket-number?reservationId=${zipTarget.publicId}`, undefined, ['ticket_operator']);
  ok('zipped-ticket-number answers the file index', zippedNumber.status === 200 && typeof zippedNumber.data === 'number', zippedNumber.data);

  const token = await api('POST', '/ticketing/api/v1/booking-order-ticket/generate-signed-token', undefined, ['ticket_operator']);
  ok('generate-signed-token returns a text token', token.status === 200 && typeof token.data === 'string' && token.data.length > 8, token.data);
  const cookie = await api('GET', '/ticketing/api/v1/booking-order-ticket/signed-cookie', undefined, ['ticket_operator']);
  ok('signed-cookie returns CloudFront cookie parts', cookie.status === 200 && typeof cookie.data === 'string' && ['CloudFront-Policy', 'CloudFront-Signature', 'CloudFront-Key-Pair-Id'].every(part => cookie.data.includes(part)), cookie.data);

  // -- checker gate reports --------------------------------------------------------
  const scansB = scanRows.filter(s => s.eventId === 902);
  const report = await api('GET', '/admin/api/v1/ticket-checker-gate/report/902');
  const reportTotal = report.data.reduce((t: number, node: any) => t + node.data.entryCount, 0);
  ok('checker report is a gate tree with the scanned totals', report.status === 200 && report.data.length > 0 && reportTotal === scansB.length, { got: reportTotal, expected: scansB.length });
  ok('gate nodes carry gate name, counts and the ids the dialog needs', report.data.every((node: any) => node.data.ticketCheckerGateName && typeof node.data.duplicateEntryCount === 'number' && node.data.eventId === 902 && node.data.ticketCheckerGateId && Array.isArray(node.children) && node.children.length > 0), report.data[0]?.data);
  ok('checker leaves carry per-checker counts', report.data.flatMap((node: any) => node.children).every((c: any) => c.ticketCheckerName && c.entryCount > 0 && typeof c.manualEntryCount === 'number'), null);
  ok('checker report counts manual entries', reportTotal > 0 && report.data.some((node: any) => node.children.some((c: any) => c.manualEntryCount > 0)) === scansB.some(s => s.manualEntry), null);
  ok('ticket_manager cannot open checker reports (403)', (await api('GET', '/admin/api/v1/ticket-checker-gate/report/902', undefined, ['ticket_manager'])).status === 403);
  ok('ticket_operator can open checker reports', (await api('GET', '/admin/api/v1/ticket-checker-gate/report/902', undefined, ['ticket_operator'])).status === 200);
  ok('unknown event 404s', (await api('GET', '/admin/api/v1/ticket-checker-gate/report/999')).status === 404);

  const duplicates = await api('GET', '/admin/api/v1/ticket-checker-gate/reports/duplicate-entries?eventId=902');
  const gateIdsB = [...new Set(scansB.map(s => String(s.gateId)))];
  const duplicatedAt = (gateId: string): string[] => {
    const counts = new Map<string, number>();
    for (const s of scansB.filter(s => String(s.gateId) === gateId)) counts.set(s.ticketNumber, (counts.get(s.ticketNumber) ?? 0) + 1);
    return [...counts.entries()].filter(([, count]) => count > 1).map(([ticketNumber]) => ticketNumber);
  };
  const expectedDupRows = gateIdsB.reduce((total, gateId) => total + duplicatedAt(gateId).length, 0);
  const dupTickets = [...new Set(scansB.map(s => s.ticketNumber).filter(n => scansB.filter(s => s.ticketNumber === n).length > 1))];
  ok('duplicate-entries returns one row per gate', duplicates.status === 200 && duplicates.data.length === report.data.length, { gates: duplicates.data?.length });
  ok('gate rows carry scanned/manual/duplicate counts', duplicates.data.every((r: any) => typeof r.scannedTickets === 'number' && typeof r.manualEntry === 'number' && typeof r.duplicateEntry === 'number' && !!r.gateId && !!r.ticketCheckerGateName), duplicates.data[0]);
  ok('duplicate counts equal the per-gate re-scans', duplicates.data.reduce((t: number, r: any) => t + r.duplicateEntry, 0) === expectedDupRows, { got: duplicates.data.reduce((t: number, r: any) => t + r.duplicateEntry, 0), expected: expectedDupRows });
  ok('some tickets really were scanned twice', dupTickets.length > 0, dupTickets.length);
  ok('manual counts equal the manual scans', duplicates.data.reduce((t: number, r: any) => t + r.manualEntry, 0) === scansB.filter(s => s.manualEntry).length, scansB.filter(s => s.manualEntry).length);

  const detailsAll = await api('GET', '/admin/api/v1/ticket-checker-gate/reports/duplicate-entries/details?eventId=902');
  ok('duplicate details list one row per gate re-scan', detailsAll.status === 200 && detailsAll.data.length === expectedDupRows && detailsAll.data.every((r: any) => r.entryCount >= 2 && r.ticketNumber && r.gate && r.checkerName && r.entryTime.includes(',')), detailsAll.data[0]);
  const firstGateId = duplicates.data[0].gateId;
  const detailsGate = await api('GET', `/admin/api/v1/ticket-checker-gate/reports/duplicate-entries/details?eventId=902&ticketCheckerGateId=${firstGateId}`);
  const expectedGateDups = duplicatedAt(String(firstGateId));
  ok('duplicate details filter by gate', detailsGate.status === 200 && detailsGate.data.length === expectedGateDups.length, { got: detailsGate.data?.length, expected: expectedGateDups.length });

  const manual = await api('POST', '/admin/api/v1/ticket-checker-gate/manual-entry-tickets/902', [String(firstGateId)]);
  const expectedManual = scansB.filter(s => String(s.gateId) === String(firstGateId) && s.manualEntry).map(s => s.ticketNumber);
  ok('manual-entry-tickets returns the typed ticket numbers of the gates', manual.status === 200 && JSON.stringify(manual.data) === JSON.stringify(expectedManual), { got: manual.data, expected: expectedManual });
  const duplicateNumbers = await api('POST', '/admin/api/v1/ticket-checker-gate/duplicate-tickets/902', [String(firstGateId)]);
  ok('duplicate-tickets returns duplicated ticket numbers of the gates', duplicateNumbers.status === 200 && duplicateNumbers.data.length === expectedGateDups.length && duplicateNumbers.data.every((n: any) => typeof n === 'string'), duplicateNumbers.data);
  ok('empty gate list is a bad request', (await api('POST', '/admin/api/v1/ticket-checker-gate/manual-entry-tickets/902', [])).status === 400);

  const exportChecker = await api('GET', '/admin/api/v1/ticket-checker-gate/export/902');
  ok('checker export rows sum to the scans with the CSV fields', exportChecker.status === 200 && exportChecker.data.reduce((t: number, r: any) => t + r.entryCount, 0) === scansB.length
    && exportChecker.data.every((r: any) => r.ticketNumber && r.ticketCheckerGateName && typeof r.ticketType === 'string' && r.ticketCheckerName), exportChecker.data[0]);

  // past event has scans as well; the upcoming one has none
  ok('the past event was scanned, the upcoming one was not', scanRows.some(s => s.eventId === 903) && !scanRows.some(s => s.eventId === 901), scanRows.map(s => s.eventId));

  console.log('\n  tables:', JSON.stringify(counts()));
  console.log('  routes:', routes('booking').length, 'booking,', routes('ticketing').length, 'ticketing,', routes('admin').length, 'admin');
  summary();
}
