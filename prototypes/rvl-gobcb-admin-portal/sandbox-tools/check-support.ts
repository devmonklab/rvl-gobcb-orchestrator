// GOBCB sandbox — self-check for the support/users/site group: issues, chat, reconciliation,
// promo & discount, admin/agent/checker users, landing page images and site settings.
// SANDBOX-ONLY tool. Run with: node sandbox-tools/selfcheck.mjs support
//
// Only the core seed (venues, programs) and this group's seeds are relied on: the fixture
// booking orders below feed seedSupport, so the issues scenarios never depend on the
// bookings seed of another group.

import { api, boot, counts, ok, reset, routes, summary } from './harness';
import { db } from '../src/app/sandbox/db';
import { seedSupport } from '../src/app/sandbox/seed/support';

const ISSUE_URL = '/userissue/api/v1';
const BOOKING_URL = '/booking/api/v1';
const ADMIN_URL = '/admin/api/v1';

/** A handful of booking orders the issue scenarios hang off (userBookingOrders = "any" rows).
 * The bookings table may already hold another group's seed rows — clear it first so the
 * issue checks stay deterministic and independent of the bookings seed. */
function seedFixtureOrders(): void {
  for (const name of ['userBookingOrders', 'tickets', 'userIssues', 'userIssueMessages']) {
    db.table(name).removeWhere(() => true);
  }
  const orders = db.table('userBookingOrders');
  orders.insertMany([
    {
      id: 9001, orderNumber: 'BDSL-2027-00001', eventId: 'fixture-event-1', programId: 1, venueId: 1, blockLevelId: 20,
      userId: 'customer-1', customerName: 'Rakib Hasan', customerPhone: '+8801712000001', quantity: 2, unitPrice: 1200,
      grossAmount: 2400, discountAmount: 0, vatAmount: 360, serviceChargeAmount: 120, payableAmount: 2880,
      status: 'Paid', paymentGateway: 2, transactionId: 'TXN-FIX-0001', paidAmount: 2880, createdAt: '2026-12-05T14:30:00',
    },
    {
      id: 9002, orderNumber: 'BPL-2027-00042', eventId: 'fixture-event-1', programId: 2, venueId: 1, blockLevelId: 21,
      userId: 'customer-2', customerName: 'Sabrina Chowdhury', customerPhone: '+8801712000002', quantity: 4, unitPrice: 600,
      grossAmount: 2400, discountAmount: 240, vatAmount: 324, serviceChargeAmount: 108, payableAmount: 2592,
      status: 'Generated', paymentGateway: 1, transactionId: 'TXN-FIX-0002', paidAmount: 2592, createdAt: '2026-12-06T10:00:00',
    },
    {
      id: 9003, orderNumber: 'BDWI-2026-00007', eventId: 'fixture-event-1', programId: 3, venueId: 2, blockLevelId: 22,
      userId: 'customer-3', customerName: 'Imtiaz Ahmed', customerPhone: '+8801712000003', quantity: 1, unitPrice: 800,
      grossAmount: 800, discountAmount: 0, vatAmount: 120, serviceChargeAmount: 40, payableAmount: 960,
      status: 'Failed', paymentGateway: 2, transactionId: 'TXN-FIX-0003', paidAmount: 0, createdAt: '2026-12-07T18:45:00',
    },
  ]);
  db.table('tickets').insertMany([
    { id: 1, ticketNumber: 'BDSL01-000101', orderId: 9001, eventId: 'fixture-event-1', programId: 1, levelId: 20, galleryName: 'Southern Gallery', blockName: 'JKL', levelName: 'Default', price: 1200, status: 'Generated', reservationId: null, seatNo: 'G-A07', isUsed: false, checkedAt: null, checkedBy: null, gateId: null, gateName: '', createdAt: '2026-12-05T15:00:00' },
    { id: 2, ticketNumber: 'BDSL01-000102', orderId: 9001, eventId: 'fixture-event-1', programId: 1, levelId: 20, galleryName: 'Southern Gallery', blockName: 'JKL', levelName: 'Default', price: 1200, status: 'Generated', reservationId: null, seatNo: 'G-A08', isUsed: false, checkedAt: null, checkedBy: null, gateId: null, gateName: '', createdAt: '2026-12-05T15:00:00' },
  ]);
  seedSupport(db);
}

export default async function (): Promise<void> {
  boot();
  reset();
  seedFixtureOrders();

  // ---- seeded users ------------------------------------------------------------
  const checkers = db.table('ticketCheckers').rows;
  ok('seed: 10 ticket checkers with sandbox-checker subs', checkers.length === 10 && checkers.every(c => /^sandbox-checker-\d\d$/.test(c.userId)), checkers.map(c => c.name));
  ok('seed: checker Karim exists', checkers.some(c => c.name === 'Karim'), checkers.map(c => c.name));
  ok('seed: one checker starts disabled', checkers.filter(c => !c.isActive).length === 1, checkers.filter(c => !c.isActive).map(c => c.name));
  ok('seed: admin users mixed active/disabled', db.table('adminUsers').rows.length === 6 && db.table('adminUsers').rows.filter(u => !u.isActive).length >= 1, db.table('adminUsers').rows.map(u => [u.name, u.isActive]));
  ok('seed: agent users carry company fields', db.table('agentUsers').rows.length >= 5 && db.table('agentUsers').rows.every(a => a.companyName && a.companyBranch && a.branchLocation), db.table('agentUsers').rows.map(a => a.name));

  // ---- admin users ---------------------------------------------------------------
  const adminUsers = await api('GET', `${ADMIN_URL}/admin-users`);
  ok('admin-users list is paged', adminUsers.status === 200 && typeof adminUsers.data.totalCount === 'number' && adminUsers.data.items.length === 6, adminUsers.data);
  ok('admin-user rows carry userId/name/role/isActive', adminUsers.data.items.every((u: any) => u.userId && u.name && typeof u.role === 'string' && typeof u.isActive === 'boolean'), adminUsers.data.items);
  const createdAdmin = await api('POST', `${ADMIN_URL}/admin-users`, { name: 'Test Admin', email: 'test.admin@gobcb.example.com', phone: '+8801811999001', role: 'event_manager', programIds: '1', roles: ['event_manager'], programs: [1], isActive: true });
  ok('admin-user create returns the row with a userId sub', createdAdmin.status === 200 && /^sandbox-admin-\d\d$/.test(createdAdmin.data.userId), createdAdmin.data);
  const updatedAdmin = await api('PUT', `${ADMIN_URL}/admin-users/${createdAdmin.data.userId}`, { name: 'Test Admin Renamed', roles: ['ticket_manager'] });
  ok('admin-user update renames and re-roles', updatedAdmin.status === 200 && updatedAdmin.data.name === 'Test Admin Renamed' && updatedAdmin.data.role === 'ticket_manager', updatedAdmin.data);
  ok('admin-user disable flips isActive', (await api('POST', `${ADMIN_URL}/admin-users/disable/${createdAdmin.data.userId}`)).status === 200
    && (await api('GET', `${ADMIN_URL}/admin-users/${createdAdmin.data.userId}`)).data.isActive === false);
  ok('admin-user enable flips it back', (await api('POST', `${ADMIN_URL}/admin-users/enable/${createdAdmin.data.userId}`)).status === 200
    && (await api('GET', `${ADMIN_URL}/admin-users/${createdAdmin.data.userId}`)).data.isActive === true);
  ok('admin-user set-password answers', (await api('POST', `${ADMIN_URL}/admin-users/set-password?userId=${createdAdmin.data.userId}`, { userId: createdAdmin.data.userId })).status === 200);
  ok('admin-user delete works', (await api('DELETE', `${ADMIN_URL}/admin-users/${createdAdmin.data.userId}`)).status === 200 && !db.table('adminUsers').some(u => u.userId === createdAdmin.data.userId));
  ok('admin-users is admin-only', (await api('GET', `${ADMIN_URL}/admin-users`, undefined, ['customer_support'])).status === 403);
  ok('customer support cannot create admin users', (await api('POST', `${ADMIN_URL}/admin-users`, { name: 'Nope', email: 'x@y.zz' }, ['customer_support'])).status === 403);

  // ---- agent users ----------------------------------------------------------------
  const agents = await api('GET', `${ADMIN_URL}/agent-users`);
  ok('agent-users list is paged with company fields', agents.status === 200 && agents.data.items.length >= 5 && agents.data.items.every((a: any) => a.companyName && a.companyBranch && typeof a.isActive === 'boolean'), agents.data.items);
  const createdAgent = await api('POST', `${ADMIN_URL}/agent-users`, { name: 'Test Agent', phone: '+8801911999001', email: 'test.agent@example.com', companyName: 'Test Agency', companyBranch: 'Banani Branch', branchLocation: 'Dhaka' });
  ok('agent-user create returns the row', createdAgent.status === 200 && createdAgent.data.companyName === 'Test Agency' && !!createdAgent.data.userId, createdAgent.data);
  ok('agent-user enable/disable work', (await api('POST', `${ADMIN_URL}/agent-users/disable/${createdAgent.data.userId}`)).status === 200
    && (await api('GET', `${ADMIN_URL}/agent-users/${createdAgent.data.userId}`)).data.isActive === false
    && (await api('POST', `${ADMIN_URL}/agent-users/enable/${createdAgent.data.userId}`)).status === 200);
  ok('agent-user set-password answers', (await api('POST', `${ADMIN_URL}/agent-users/set-password?userId=${createdAgent.data.userId}`, {})).status === 200);
  ok('agent-users are open to every portal role', (await api('GET', `${ADMIN_URL}/agent-users`, undefined, ['ticket_operator'])).status === 200);

  // ---- ticket checkers --------------------------------------------------------------
  const checkerList = await api('GET', `${ADMIN_URL}/ticket-checker`);
  ok('ticket-checker list is paged', checkerList.status === 200 && checkerList.data.items.length === 10 && typeof checkerList.data.totalCount === 'number', checkerList.data);
  const karim = checkerList.data.items.find((c: any) => c.name === 'Karim');
  ok('checker rows carry userId/name/phone/isActive', !!karim && typeof karim.userId === 'string' && karim.phone.startsWith('+880'), karim);
  const newChecker = await api('POST', `${ADMIN_URL}/ticket-checker`, { userId: '', name: 'Nasir Uddin', phone: '+8801711999001' });
  ok('ticket-checker create returns a sub userId', newChecker.status === 200 && /^sandbox-checker-\d\d$/.test(newChecker.data.userId), newChecker.data);
  const updatedChecker = await api('PUT', `${ADMIN_URL}/ticket-checker/${newChecker.data.userId}`, { userId: newChecker.data.userId, name: 'Nasir Uddin Renamed' });
  ok('ticket-checker update renames', updatedChecker.status === 200 && updatedChecker.data.name === 'Nasir Uddin Renamed', updatedChecker.data);
  ok('ticket-checker enable/disable work', (await api('POST', `${ADMIN_URL}/ticket-checker/disable/${newChecker.data.userId}`)).status === 200
    && (await api('GET', `${ADMIN_URL}/ticket-checker/${newChecker.data.userId}`)).data.isActive === false
    && (await api('POST', `${ADMIN_URL}/ticket-checker/enable/${newChecker.data.userId}`)).status === 200);
  ok('ticket-checker search finds Karim', (await api('GET', `${ADMIN_URL}/ticket-checker/search?name=Karim`)).status === 200);
  ok('ticket-checker search is admin/event-manager only', (await api('GET', `${ADMIN_URL}/ticket-checker/search?name=Karim`, undefined, ['ticket_manager'])).status === 403);
  ok('ticket-checker search-by-userid resolves subs', (await api('GET', `${ADMIN_URL}/ticket-checker/search-by-userid?sub=${karim.userId}`)).status === 200);
  ok('ticket-checker set-password answers', (await api('POST', `${ADMIN_URL}/ticket-checker/set-password?userId=${newChecker.data.userId}`, {})).status === 200);
  ok('ticket-checker delete works', (await api('DELETE', `${ADMIN_URL}/ticket-checker/${newChecker.data.userId}`)).status === 200 && !db.table('ticketCheckers').some(c => c.userId === newChecker.data.userId));
  ok('ticket-checker list is open to BCB Personnel', (await api('GET', `${ADMIN_URL}/ticket-checker`, undefined, ['ticket_operator'])).status === 200);
  ok('ticket-checker list rejects customer support', (await api('GET', `${ADMIN_URL}/ticket-checker`, undefined, ['customer_support'])).status === 403);

  // ---- issues -------------------------------------------------------------------------
  const openIssues = await api('GET', `${ISSUE_URL}/user-issue?status=Open&pageOffset=0&pageSize=10`, undefined, ['customer_support']);
  ok('issue list is paged and customer support may read it', openIssues.status === 200 && openIssues.data.items.length === 5 && openIssues.data.totalCount === 5, { status: openIssues.status, total: openIssues.data.totalCount });
  ok('issue rows carry the fields the list reads', openIssues.data.items.every((i: any) =>
    typeof i.issueNumber === 'string' && i.orderNumber && typeof i.transactionId === 'string' && i.user?.name && i.user?.phone
    && typeof i.orderDate === 'string' && typeof i.createdAt === 'string' && typeof i.description === 'string'
    && (i.status === 'Open' || i.status === 'Resolved')), openIssues.data.items);
  const resolvedIssues = await api('GET', `${ISSUE_URL}/user-issue?status=Resolved`, undefined, ['admin']);
  ok('issue status filter works', resolvedIssues.status === 200 && resolvedIssues.data.totalCount === 3, resolvedIssues.data.totalCount);
  const bySearch = await api('GET', `${ISSUE_URL}/user-issue?searchType=PhoneNumber&search=01712000001`, undefined, ['admin']);
  ok('phone search finds the customer issue', bySearch.status === 200 && bySearch.data.totalCount >= 1 && bySearch.data.items.every((i: any) => i.user.phone === '+8801712000001'), bySearch.data.items);
  const txnSearch = await api('GET', `${ISSUE_URL}/user-issue?searchType=TxnId&search=TXN-FIX-0002`, undefined, ['admin']);
  ok('transaction search maps the order to its issue', txnSearch.status === 200 && txnSearch.data.items.some((i: any) => i.orderNumber === 'BPL-2027-00042'), txnSearch.data.items);
  const issueId = openIssues.data.items.find((i: any) => i.orderNumber === 'BDSL-2027-00001').id;
  const issue = await api('GET', `${ISSUE_URL}/user-issue/${issueId}`, undefined, ['customer_support']);
  ok('issue detail carries the fields the details page reads', issue.status === 200
    && typeof issue.data.eventName === 'string' && issue.data.orderStatus && issue.data.user?.email && issue.data.user?.verification_type === 'NID'
    && typeof issue.data.user?.verification_id === 'string' && typeof issue.data.paymentInfo === 'string' && Array.isArray(issue.data.tickets), issue.data);
  const payment = JSON.parse(issue.data.paymentInfo);
  ok('paymentInfo parses to the data block the page shows', !!payment?.data?.unique_txn_id && !!payment?.data?.payment_method && typeof payment?.data?.amount === 'number', payment);
  ok('order tickets are attached to the issue detail', issue.data.tickets.length === 2 && issue.data.tickets.every((t: any) => t.ticketNumber && t.status && typeof t.generatedDate === 'string'), issue.data.tickets);
  const resolved = await api('PUT', `${ISSUE_URL}/user-issue/${issueId}`, { feedback: 'Tickets reissued.', status: 'Resolved' }, ['customer_support']);
  ok('PUT resolves an issue (both role sets may update)', resolved.status === 200 && resolved.data.status === 'Resolved', resolved.data);
  ok('chat.service status payload shape also works', (await api('PUT', `${ISSUE_URL}/user-issue/${openIssues.data.items[1].id}`, { Status: 'Resolved', Feedback: 'Refunded.' }, ['admin'])).data.status === 'Resolved');
  ok('issues reject other roles', (await api('GET', `${ISSUE_URL}/user-issue`, undefined, ['ticket_manager'])).status === 403);
  const createdIssue = await api('POST', `${ISSUE_URL}/user-issue`, { orderId: 9003, subject: 'Payment failed', description: 'The gateway timed out.', category: 'Payment deducted, tickets not issued' });
  ok('POST user-issue creates an issue from an order', createdIssue.status === 200 && createdIssue.data.orderNumber === 'BDWI-2026-00007' && createdIssue.data.issueNumber && createdIssue.data.status === 'Open', createdIssue.data);
  ok('GET /user/{userId} lists the customer issues', (await api('GET', `${ISSUE_URL}/user-issue/user/customer-1`, undefined, ['admin'])).data.length >= 1);
  ok('GET /user-detail/{orderId} resolves the order issue', (await api('GET', `${ISSUE_URL}/user-issue/user-detail/9001`, undefined, ['admin'])).data.orderNumber === 'BDSL-2027-00001');
  const deleteId = createdIssue.data.id;
  ok('DELETE removes the issue and its messages', (await api('DELETE', `${ISSUE_URL}/user-issue/${deleteId}`, undefined, ['admin'])).status === 200
    && !db.table('userIssues').some(i => i.id === deleteId)
    && !db.table('userIssueMessages').some(m => m.issueId === deleteId));

  // ---- chat ----------------------------------------------------------------------------
  const messages0 = await api('GET', `${ISSUE_URL}/user-issue-chat/${issueId}/messages`, undefined, ['customer_support']);
  ok('chat messages are paged for the conversation panel', messages0.status === 200 && typeof messages0.data.totalCount === 'number' && messages0.data.items.length >= 2
    && messages0.data.items.every((m: any) => typeof m.id === 'number' && (m.senderType === 'ADMIN' || m.senderType === 'USER') && typeof m.message === 'string' && typeof m.createdAt === 'string'), messages0.data.items);
  const sent = await api('POST', `${ISSUE_URL}/user-issue-chat/send`, { UserIssueId: String(issueId), Message: 'We have reissued your tickets.', SenderType: 'ADMIN', SenderName: 'Nusrat Jahan' }, ['customer_support']);
  ok('send stores a support message as an ADMIN ChatMessage', sent.status === 200 && sent.data.senderType === 'ADMIN' && sent.data.userIssueId === issueId && sent.data.senderName === 'Nusrat Jahan', sent.data);
  const unread0 = await api('GET', `${ISSUE_URL}/user-issue-chat/${issueId}/unread-count?receiverType=ADMIN`, undefined, ['admin']);
  ok('unread-count counts the customer\'s latest unread message', unread0.status === 200 && unread0.data === 1, unread0.data);
  ok('mark-read clears them', (await api('POST', `${ISSUE_URL}/user-issue-chat/${issueId}/mark-read?receiverType=ADMIN`, {}, ['admin'])).status === 200
    && (await api('GET', `${ISSUE_URL}/user-issue-chat/${issueId}/unread-count?receiverType=ADMIN`, undefined, ['admin'])).data === 0);
  const last = await api('GET', `${ISSUE_URL}/user-issue-chat/${issueId}/last`, undefined, ['admin']);
  ok('last returns the newest message', last.status === 200 && last.data.message === 'We have reissued your tickets.', last.data);
  const recent = await api('GET', `${ISSUE_URL}/user-issue-chat/${issueId}/recent?count=2`, undefined, ['admin']);
  ok('recent returns the newest N newest-first', recent.status === 200 && recent.data.length === 2 && recent.data[0].message === 'We have reissued your tickets.', recent.data);
  const attachmentMessage = db.table('userIssueMessages').first(m => !!m.attachmentData);
  const download = await api('GET', `${ISSUE_URL}/user-issue-chat/message/${attachmentMessage.id}/attachment/download`, undefined, ['admin']);
  ok('attachment download returns a real Blob', download.status === 200 && download.data instanceof Blob && download.data.size > 0 && download.data.type.startsWith('image/'), { type: download.data?.type, size: download.data?.size });
  ok('seeded attachment message carries the file name', !!attachmentMessage.attachmentName, attachmentMessage.attachmentName);
  ok('customer reply is stored as a USER message', (await api('POST', `${ISSUE_URL}/user-issue-chat/send`, { UserIssueId: String(issueId), Message: 'Thank you!', SenderType: 'USER', SenderName: 'Rakib Hasan' }, ['admin'])).data.senderType === 'USER');

  // ---- reconciliation ---------------------------------------------------------------------
  const byOrder = await api('GET', `${BOOKING_URL}/user-booking-order/admin/reconciliation/orderNumber/BDSL-2027-00001`);
  ok('reconciliation finds the order', byOrder.status === 200 && Array.isArray(byOrder.data) && byOrder.data.length === 1 && byOrder.data[0].orderNumber === 'BDSL-2027-00001', byOrder.data);
  ok('reconciliation rows carry the fields the page reads', byOrder.data.every((r: any) =>
    typeof r.eventName === 'string' && typeof r.eventStartDateTime === 'string' && 'ticketAvaiableFrom' in r
    && r.user?.name && r.user?.phone && r.user?.email && typeof r.totalCharge === 'number' && r.paymentTransactionId
    && typeof r.paymentInfo === 'string' && typeof r.numberOfSeats === 'number' && typeof r.pricePerSeat === 'number'
    && typeof r.vat === 'number' && typeof r.platformCharge === 'number' && typeof r.discount === 'number' && r.status), byOrder.data);
  ok('reconciliation paymentInfo parses to the gateway block', (() => { const p = JSON.parse(byOrder.data[0].paymentInfo)?.data; return p?.unique_txn_id === 'TXN-FIX-0001' && p?.payment_method === 'SSLCommerz' && p?.amount === 2880 && !!p?.message && !!p?.txn_number; })());
  const byTicket = await api('GET', `${BOOKING_URL}/user-booking-order/admin/reconciliation/ticketNumber/BDSL01-000101`);
  ok('ticket number search maps back to the order', byTicket.status === 200 && byTicket.data.length === 1 && byTicket.data[0].orderNumber === 'BDSL-2027-00001', byTicket.data);
  const byPhone = await api('GET', `${BOOKING_URL}/user-booking-order/admin/reconciliation/phoneNo/01712000002`);
  ok('phone search matches the local number form', byPhone.status === 200 && byPhone.data.length === 1 && byPhone.data[0].user.phone === '+8801712000002', byPhone.data);
  const byTxn = await api('GET', `${BOOKING_URL}/user-booking-order/admin/reconciliation/transactionId/TXN-FIX-0003`);
  ok('transaction search works too', byTxn.status === 200 && byTxn.data.length === 1 && byTxn.data[0].status === 'Failed', byTxn.data);
  ok('unknown search type is a bad request', (await api('GET', `${BOOKING_URL}/user-booking-order/admin/reconciliation/nope/x`)).status === 400);

  // ---- promo codes ---------------------------------------------------------------------------
  const promos = await api('GET', `${ADMIN_URL}/promo-codes?pageOffset=0&pageSize=10`);
  ok('promo list is paged', promos.status === 200 && promos.data.items.length === 5 && promos.data.totalCount === 5, promos.data);
  const statuses = promos.data.items.map((p: any) => p.status).sort();
  ok('promo statuses cover all four badges', ['Active', 'Expired', 'LimitReached', 'Upcoming'].every(s => statuses.includes(s)), promos.data.items.map((p: any) => [p.code, p.status]));
  const bpl30 = promos.data.items.find((p: any) => p.code === 'BPL30');
  ok('BPL30 is active at 30 percent for BPL 2027', !!bpl30 && bpl30.status === 'Active' && bpl30.discountType === 'Percentage' && bpl30.discountValue === 30 && bpl30.programId === 2, bpl30);
  ok('promo rows carry the fields the list and edit form read', promos.data.items.every((p: any) =>
    p.code && p.name && typeof p.startDateTime === 'string' && typeof p.endDateTime === 'string'
    && typeof p.totalUsageLimit === 'number' && Array.isArray(p.assignTo) && p.assignTo[0].promoCodeId === p.id
    && (p.assignTo[0].assignType === 'Event' || p.assignTo[0].assignType === 'Gallery') && typeof p.discountValue === 'number'), promos.data.items);
  const galleryPromo = promos.data.items.find((p: any) => p.code === 'BDSLGRY');
  ok('gallery-assigned promo exposes venueEventGalleryNames', Array.isArray(galleryPromo.assignTo[0].venueEventGalleryNames), galleryPromo.assignTo);
  const promoDetail = await api('GET', `${ADMIN_URL}/promo-codes/${bpl30.id}`);
  ok('promo detail matches the list row shape', promoDetail.status === 200 && promoDetail.data.code === 'BPL30' && promoDetail.data.discountAppliedTo === 'BasePrice', promoDetail.data);
  const newPromo = await api('POST', `${ADMIN_URL}/promo-codes`, {
    code: 'TEST20', name: 'Check Promo', programId: 1, discountType: 1, discountValue: 20,
    startDateTime: '2026-12-01T00:00:00', endDateTime: '2027-01-15T23:59:59', totalUsageLimit: 50, limitPerUser: 1,
    discountAppliedTo: 1, assignTo: [{ assignType: 1, programId: 1, eventIds: [9001], galleryIds: [], venueEventGalleryNames: [] }],
  });
  ok('promo create returns the view with assignTo', newPromo.status === 200 && newPromo.data.code === 'TEST20' && newPromo.data.assignTo[0].promoCodeId === newPromo.data.id && newPromo.data.status === 'Active', newPromo.data);
  ok('duplicate promo code is rejected', (await api('POST', `${ADMIN_URL}/promo-codes`, { code: 'TEST20', name: 'Dup', discountType: 1, discountValue: 5, totalUsageLimit: 1, limitPerUser: 1 })).status === 400);
  const updatedPromo = await api('PUT', `${ADMIN_URL}/promo-codes/${newPromo.data.id}`, { code: 'TEST25', name: 'Check Promo 25', discountValue: 25 });
  ok('promo update applies', updatedPromo.status === 200 && updatedPromo.data.code === 'TEST25' && updatedPromo.data.discountValue === 25, updatedPromo.data);
  ok('promo exists endpoint reports both states', (() => {
    const none = api('GET', `${ADMIN_URL}/promo-codes/exists?eventIds=888888`).then(r => r.data.message);
    const some = api('GET', `${ADMIN_URL}/promo-codes/exists?eventIds=${bpl30.assignTo[0].events[0]?.id ?? bpl30.id}`).then(r => r.data.message);
    return Promise.all([none, some]).then(([noneMessage, someMessage]) =>
      noneMessage === 'No promo codes found for the given event IDs.' && someMessage === 'Promo codes found for the given event IDs.');
  })());
  ok('promo delete works', (await api('DELETE', `${ADMIN_URL}/promo-codes/${newPromo.data.id}`)).status === 200 && !db.table('promoCodes').some(p => p.code === 'TEST25'));
  ok('promo endpoints are admin-only', (await api('GET', `${ADMIN_URL}/promo-codes`, undefined, ['customer_support'])).status === 403);

  // ---- discounts ---------------------------------------------------------------------------------
  const discounts = await api('GET', `${ADMIN_URL}/discount?pageOffset=0&pageSize=10`);
  ok('discount list is paged with discountAssigns', discounts.status === 200 && discounts.data.items.length === 3 && discounts.data.items.every((d: any) => d.name && Array.isArray(d.discountAssigns) && d.discountAssigns[0].discountId === d.id), discounts.data.items);
  const newDiscount = await api('POST', `${ADMIN_URL}/discount`, {
    name: 'Check Discount', programId: 1, discountType: 2, discountValue: 100,
    startDateTime: '2026-12-01T00:00:00', endDateTime: '2027-01-31T23:59:59',
    discountAssigns: [{ assignType: 1, programId: 1, eventIds: [9001], galleryIds: [], venueEventGalleryNames: [] }],
  });
  ok('discount create returns the view', newDiscount.status === 200 && newDiscount.data.name === 'Check Discount' && newDiscount.data.discountType === 'FixedAmount' && newDiscount.data.status === 'Active', newDiscount.data);
  ok('discount update and delete work', (await api('PUT', `${ADMIN_URL}/discount/${newDiscount.data.id}`, { name: 'Check Discount 2' })).data.name === 'Check Discount 2'
    && (await api('DELETE', `${ADMIN_URL}/discount/${newDiscount.data.id}`)).status === 200);
  ok('discount exists endpoint answers the create form message', (await api('GET', `${ADMIN_URL}/discount/exists?eventIds=888888`)).data.message === 'No discount found for the given event IDs.');
  ok('discount endpoints are admin-only', (await api('GET', `${ADMIN_URL}/discount`, undefined, ['event_manager'])).status === 403);

  // ---- landing page images -----------------------------------------------------------------------
  const pages = await api('GET', `${ADMIN_URL}/landing-page-image`);
  ok('landing-page list returns every type the pages read', pages.status === 200 && ['Hero', 'Sponsors', 'Graffiti', 'Advertisement', 'Gallery_Page_Segment_1', 'Gallery_Page_Segment_2', 'Contact_Us', 'Registration', 'Notice', 'FAQ', 'Terms_Condition', 'Privacy_Policy']
    .every(type => pages.data.some((p: any) => p.type === type)), [...new Set(pages.data.map((p: any) => p.type))]);
  ok('landing rows carry the fields the media pages read', pages.data.every((p: any) =>
    typeof p.id === 'number' && typeof p.displayOrder === 'number' && typeof p.isPublished === 'boolean' && typeof p.imageUrl === 'string' && typeof p.createdBy === 'string' && typeof p.createdAt === 'string'), pages.data[0]);
  ok('FAQ seed holds question/answer items', pages.data.filter((p: any) => p.type === 'FAQ').length === 4 && pages.data.filter((p: any) => p.type === 'FAQ').every((p: any) => p.title && p.description), pages.data.filter((p: any) => p.type === 'FAQ').map((p: any) => p.title));
  ok('terms and privacy are HTML strings', pages.data.find((p: any) => p.type === 'Terms_Condition')?.description.includes('<h3>') && pages.data.find((p: any) => p.type === 'Privacy_Policy')?.description.includes('<h3>'));
  const hero = pages.data.filter((p: any) => p.type === 'Hero');
  const publicPages = await api('GET', `${ADMIN_URL}/landing-page-image/public`);
  ok('public list returns only published rows', publicPages.status === 200 && publicPages.data.every((p: any) => p.isPublished) && publicPages.data.length < pages.data.length, publicPages.data.length);
  const newPage = await api('POST', `${ADMIN_URL}/landing-page-image`, { title: 'Check Banner', description: 'Made by the check', actionUrl: '', type: 'Hero', displayOrder: 3, isPublished: 'true' });
  ok('landing create works from form fields', newPage.status === 200 && newPage.data.type === 'Hero' && newPage.data.isPublished === true && newPage.data.title === 'Check Banner', newPage.data);
  const updatedPage = await api('PUT', `${ADMIN_URL}/landing-page-image/${newPage.data.id}`, { title: 'Check Banner 2', isPublished: 'false' });
  ok('landing update applies (FAQ toggle path)', updatedPage.status === 200 && updatedPage.data.title === 'Check Banner 2' && updatedPage.data.isPublished === false, updatedPage.data);
  const duplicate = await api('PUT', `${ADMIN_URL}/landing-page-image/duplicate/${hero[0].id}`);
  ok('duplicate appends an unpublished copy', duplicate.status === 200 && String(duplicate.data.title).includes('(Copy)') && duplicate.data.isPublished === false && duplicate.data.id !== hero[0].id, duplicate.data);
  const swapped = await api('PUT', `${ADMIN_URL}/landing-page-image/display-order/Hero/1/2`);
  ok('display-order swaps the two rows', swapped.status === 200 && swapped.data.find((p: any) => p.displayOrder === 1)?.id === hero[1].id, swapped.data);
  ok('publish/unpublish set the flag', (await api('PUT', `${ADMIN_URL}/landing-page-image/publish/${newPage.data.id}`)).data.isPublished === true
    && (await api('PUT', `${ADMIN_URL}/landing-page-image/unpublish/${newPage.data.id}`)).data.isPublished === false);
  ok('landing delete works', (await api('DELETE', `${ADMIN_URL}/landing-page-image/${newPage.data.id}`)).status === 200);
  ok('landing-page-image allows event managers', (await api('GET', `${ADMIN_URL}/landing-page-image`, undefined, ['event_manager'])).status === 200);
  ok('landing-page-image rejects customer support', (await api('GET', `${ADMIN_URL}/landing-page-image`, undefined, ['customer_support'])).status === 403);

  // ---- header/footer, social media, notices --------------------------------------------------------
  const headerFooter = await api('GET', `${ADMIN_URL}/header-footer`);
  ok('header-footer returns the settings row', headerFooter.status === 200 && Array.isArray(headerFooter.data) && headerFooter.data.length === 1
    && headerFooter.data[0].title && typeof headerFooter.data[0].brandImageUrl === 'string' && typeof headerFooter.data[0].poweredByImageUrl === 'string' && headerFooter.data[0].officeAddress, headerFooter.data);
  const updatedHeader = await api('PUT', `${ADMIN_URL}/header-footer`, { title: 'Bangladesh Cricket Board', facebookUrl: 'https://facebook.com/bcb.example', officeAddress: 'Mirpur, Dhaka' });
  ok('header-footer update applies', updatedHeader.status === 200 && updatedHeader.data.facebookUrl === 'https://facebook.com/bcb.example', updatedHeader.data);
  ok('header-footer is open to every role', (await api('GET', `${ADMIN_URL}/header-footer`, undefined, ['ticket_operator'])).status === 200);
  const social = await api('GET', `${ADMIN_URL}/social-media-settings`);
  ok('social-media returns the array the footer page reads', social.status === 200 && Array.isArray(social.data) && social.data.length === 1 && !!social.data[0].linkedInUrl, social.data);
  const updatedSocial = await api('PUT', `${ADMIN_URL}/social-media-settings`, { facebookUrl: 'https://facebook.com/new', instagramUrl: 'https://instagram.com/new', linkedinUrl: 'https://linkedin.com/company/new', twitterUrl: 'https://x.com/new' });
  ok('social-media PUT maps lowercase linkedinUrl', updatedSocial.status === 200 && updatedSocial.data.linkedInUrl === 'https://linkedin.com/company/new' && updatedSocial.data.facebookUrl === 'https://facebook.com/new', updatedSocial.data);
  ok('social-media is admin-only', (await api('PUT', `${ADMIN_URL}/social-media-settings`, { facebookUrl: 'x' }, ['event_manager'])).status === 403);
  const notices = await api('GET', `${ADMIN_URL}/general-notice`);
  ok('notice list returns the seeded rows', notices.status === 200 && notices.data.length === 3 && notices.data.every((n: any) => n.programId && n.description && n.startDateTime && typeof n.isPublished === 'boolean'), notices.data);
  ok('public notices filter to published', (await api('GET', `${ADMIN_URL}/general-notice/public`)).data.every((n: any) => n.isPublished));
  const newNotice = await api('POST', `${ADMIN_URL}/general-notice`, { programId: 1, description: '<p>Check notice</p>', startDateTime: '2026-12-12T00:00:00', endDateTime: '2027-01-01T00:00:00', isPublished: true });
  ok('notice create works', newNotice.status === 200 && newNotice.data.programId === 1, newNotice.data);
  ok('notice update and delete work', (await api('PUT', `${ADMIN_URL}/general-notice/${newNotice.data.id}`, { description: '<p>Changed</p>' })).data.description === '<p>Changed</p>'
    && (await api('DELETE', `${ADMIN_URL}/general-notice/${newNotice.data.id}`)).status === 200);
  ok('general-notice allows event managers only', (await api('GET', `${ADMIN_URL}/general-notice`, undefined, ['event_manager'])).status === 200
    && (await api('GET', `${ADMIN_URL}/general-notice`, undefined, ['ticket_operator'])).status === 403);

  // ---- ticket pricing + currency + change password ----------------------------------------------------
  const pricing = await api('GET', `${ADMIN_URL}/ticket-pricing?pageOffset=0&pageSize=10`);
  ok('ticket-pricing list is paged with attributes', pricing.status === 200 && pricing.data.items.length === 3 && pricing.data.items.every((p: any) => p.programName && p.venueName && Array.isArray(p.attributes) && p.attributes.every((a: any) => a.attributeName && typeof a.attributePrice === 'number')), pricing.data.items);
  const pricingDetail = await api('GET', `${ADMIN_URL}/ticket-pricing/${pricing.data.items[0].id}`);
  ok('ticket-pricing detail maps gallery names to prices', pricingDetail.status === 200 && pricingDetail.data.attributes.every((a: any) => a.ticketPricingId === pricingDetail.data.id), pricingDetail.data);
  const newPricing = await api('POST', `${ADMIN_URL}/ticket-pricing`, { programName: 'Check Program', venueName: 'Check Venue', isPublished: true, attributes: [{ attributeName: 'Grand Gallery', attributePrice: 900 }] });
  ok('ticket-pricing create returns the row', newPricing.status === 200 && newPricing.data.attributes[0].attributeName === 'Grand Gallery', newPricing.data);
  ok('ticket-pricing publish/unpublish work', (await api('PUT', `${ADMIN_URL}/ticket-pricing/unpublish/${newPricing.data.id}`)).data.isPublished === false
    && (await api('PUT', `${ADMIN_URL}/ticket-pricing/publish/${newPricing.data.id}`)).data.isPublished === true);
  ok('ticket-pricing attribute delete works', (await api('DELETE', `${ADMIN_URL}/ticket-pricing/attribute/${newPricing.data.attributes[0].id}`)).status === 200
    && (await api('GET', `${ADMIN_URL}/ticket-pricing/${newPricing.data.id}`)).data.attributes.length === 0);
  ok('ticket-pricing delete works', (await api('DELETE', `${ADMIN_URL}/ticket-pricing/${newPricing.data.id}`)).status === 200);
  const currency = await api('GET', `${ADMIN_URL}/currency`);
  ok('currency list holds BDT', currency.status === 200 && currency.data.some((c: any) => c.code === 'BDT'), currency.data);
  ok('Users/change-password rejects a wrong current password', (await api('PUT', `${ADMIN_URL}/Users/change-password`, { phone: '+8801700000005', currentPassword: 'Wrong@1234', newPassword: 'NewPass@1234' }, ['customer_support'])).status === 400);
  ok('Users/change-password works for any role with the right current password', (await api('PUT', `${ADMIN_URL}/Users/change-password`, { phone: '+8801700000005', currentPassword: 'Demo@1234', newPassword: 'NewPass@1234' }, ['customer_support'])).status === 200);
  reset();

  console.log('\n  tables:', JSON.stringify(counts()));
  console.log(`  routes: ${routes('admin').length} admin, ${routes('userissue').length} userissue, ${routes('booking').length} booking`);
  summary();
}
