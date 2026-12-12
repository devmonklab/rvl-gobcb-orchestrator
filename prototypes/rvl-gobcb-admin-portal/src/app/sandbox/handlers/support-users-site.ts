// GOBCB sandbox — Issues, Reconciliation, Promo & Discount, Users, Site Settings.
// SANDBOX-ONLY file: none of this exists in the real portal.
//
// Mirrors (route + roles copied from):
//   Admin/UserIssueController.cs, Admin/UserIssueChatController.cs      → service `userissue`
//   Booking/UserBookingOrderController.cs (admin/reconciliation)        → service `booking`
//   Admin/PromoCodeController.cs, Admin/DiscountController.cs           → service `admin`
//   Admin/AdminUsersController.cs, AgentUserController.cs, TicketCheckerController.cs
//   Admin/LandingPageImageController.cs, HeaderFooterController.cs, SocialMediaSettingsController.cs
//   Admin/GeneralNoticeController.cs, TicketPricingController.cs, CurrencyController.cs
//
// Controllers without a class-level [Authorize] (agent users, chat, header-footer,
// ticket pricing, currency) only require an authenticated portal account, so those
// routes accept every demo role.

import { db, logActivity, Row } from '../db';
import { badRequest, Ctx, fileDataUrl, Method, notFound, route, ROLES, Role } from '../router';
import { changePassword } from '../auth';
import { pad, promoStatus } from '../rules/tickets';
import { paginate, searchRows, sortBy } from '../rules/query';
import { toBool, toNum, toStr } from '../rules/convert';

const T = (name: string) => db.table(name);
const nowIso = (): string => new Date().toISOString();
const by = (ctx: Ctx): string => ctx.account?.name ?? 'System';

// ---- shared row helpers ------------------------------------------------------

const firstByEventId = (eventId: string): Row | undefined =>
  T('events').first(e => e.eventId === eventId || e.id === eventId);

const orderOf = (issue: Row): Row | undefined => T('userBookingOrders').get(issue.orderId);

/** Deterministic stand-in for the customer e-mail the booking rows do not carry. */
const customerEmail = (name: string, phone: string): string => {
  const slug = String(name).toLowerCase().replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '') || 'customer';
  return `${slug}.${String(phone).replace(/\D/g, '').slice(-4)}@mail.example.com`;
};

const gatewayName = (paymentGateway: number): string => (paymentGateway === 1 ? 'DgePay' : paymentGateway === 2 ? 'SSLCommerz' : 'bKash');

/** The payment block the pages read as `JSON.parse(paymentInfo).data`. */
const paymentInfoJson = (order: Row): string =>
  JSON.stringify({
    data: {
      unique_txn_id: order.transactionId,
      payment_method: gatewayName(order.paymentGateway),
      amount: order.paidAmount ?? order.payableAmount,
      message: 'Transaction successful',
      txn_number: `TXN${pad(order.id, 8)}`,
    },
  });

// ---- user issues (features/issues) -------------------------------------------

/**
 * Issue as the pages read it: the list shows issueNumber/orderNumber/transactionId,
 * user.name/user.phone, orderDate, description, status; the details page also reads
 * eventName, orderStatus, user.email/verification_* , paymentInfo and tickets[].
 */
function issueView(issue: Row): Row {
  const order = orderOf(issue);
  const event = order ? firstByEventId(order.eventId) : undefined;
  const tickets = T('tickets')
    .where(t => Number(t.orderId) === Number(issue.orderId))
    .map(t => ({ ticketNumber: t.ticketNumber, status: t.status, generatedDate: t.createdAt }));
  const settings = order ? T('eventSettings').first(s => s.eventId === order.eventId) : undefined;
  const availableFrom = order && event
    ? new Date(new Date(event.startDateTime).getTime() - toNum(settings?.ticketAvailableFromHour) * 60 * 60 * 1000).toISOString()
    : null;
  return {
    ...issue,
    issueNumber: issue.issueNumber ?? `ISS-${pad(issue.id, 5)}`,
    transactionId: order?.transactionId ?? '',
    orderDate: order?.createdAt ?? '',
    orderStatus: order?.status ?? '',
    eventName: event?.name ?? '',
    user: {
      name: issue.customerName ?? order?.customerName ?? '',
      email: customerEmail(issue.customerName ?? '', issue.phone ?? ''),
      phone: issue.phone ?? order?.customerPhone ?? '',
      verification_type: 'NID',
      verification_id: `BN${String(issue.phone ?? '').replace(/\D/g, '').slice(-9) || '000000000'}`,
    },
    paymentInfo: order ? paymentInfoJson(order) : '',
    ticketAvaiableFrom: availableFrom, // (sic) — the portal spells the field without the second 'l'
    tickets,
  };
}

/** The status of the user's own orders, used by /user/{userId} and /user-detail/{orderId}. */
const statusOf = (issue: Row): string => issue.status ?? 'Open';

function findIssues(search: string, searchType: string): Row[] {
  const issues = T('userIssues').rows;
  const needle = search.trim().toLowerCase();
  if (!needle) return issues;
  switch (searchType) {
    case 'IssueId':
      return issues.filter(issue => String(issue.issueNumber ?? `ISS-${pad(issue.id, 5)}`).toLowerCase().includes(needle));
    case 'OrderId':
      return issues.filter(issue => String(issue.orderNumber ?? '').toLowerCase().includes(needle));
    case 'PhoneNumber':
      return issues.filter(issue => String(issue.phone ?? '').replace(/\D/g, '').includes(needle.replace(/\D/g, '')));
    case 'TxnId': {
      const matched = new Set(
        T('userBookingOrders')
          .where(order => String(order.transactionId ?? '').toLowerCase().includes(needle))
          .map(order => order.id),
      );
      return issues.filter(issue => matched.has(Number(issue.orderId)));
    }
    default:
      return searchRows(issues, needle, ['issueNumber', 'orderNumber', 'customerName', 'phone', 'subject']);
  }
}

function listIssues(ctx: Ctx): Row {
  let rows = findIssues(ctx.q('search'), ctx.q('searchType'));
  const status = ctx.q('status');
  if (status && status.toLowerCase() !== 'all') rows = rows.filter(issue => statusOf(issue).toLowerCase() === status.toLowerCase());
  const programId = ctx.n('programId');
  if (programId > 0) rows = rows.filter(issue => Number(issue.programId) === programId);
  const order = ctx.q('sortOrder', 'desc') === 'asc' ? 'asc' : 'desc';
  rows = sortBy(rows, issue => issue.id, order === 'desc');
  const page = paginate(rows, ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(issueView), totalCount: page.totalCount };
}

function getIssue(ctx: Ctx): Row {
  const issue = T('userIssues').get(ctx.p('id'));
  if (!issue) throw notFound('Issue');
  return issueView(issue);
}

function issuesByUser(ctx: Ctx): Row[] {
  return T('userIssues')
    .where(issue => issue.userId === ctx.p('userId') || String(issue.userId) === ctx.params['userId'])
    .map(issueView);
}

function issueByOrder(ctx: Ctx): Row {
  const order = T('userBookingOrders').first(o => String(o.orderNumber) === ctx.params['orderId'] || String(o.id) === ctx.params['orderId']);
  const issue = T('userIssues').first(i => Number(i.orderId) === Number(order?.id));
  if (!issue) throw notFound('Issue');
  return issueView(issue);
}

function createIssue(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const order = T('userBookingOrders').get(toNum(body.orderId));
  if (!order) throw badRequest('A valid order is required to report an issue.');
  const issues = T('userIssues');
  const issue = issues.insert({
    programId: order.programId,
    orderId: order.id,
    orderNumber: order.orderNumber,
    userId: toStr(body.userId) || order.userId,
    customerName: order.customerName,
    phone: order.customerPhone,
    subject: toStr(body.subject) || 'Order issue',
    description: toStr(body.description),
    category: toStr(body.category) || 'Other',
    status: 'Open',
    feedback: '',
    createdAt: nowIso(),
    updatedAt: nowIso(),
  });
  issue.issueNumber = `ISS-${pad(issue.id, 5)}`;
  T('userIssueMessages').insert({
    issueId: issue.id,
    senderRole: 'Customer',
    senderName: issue.customerName,
    message: issue.description,
    attachmentName: '',
    isRead: false,
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'UserIssue', entityName: 'UserIssue', action: 'Issue created', entityId: issue.id, programId: issue.programId, details: issue.issueNumber, by: by(ctx) });
  return issueView(issue);
}

/** PUT body is {feedback, status} from the list page and {Status, Feedback} from chat.service. */
function updateIssue(ctx: Ctx): Row {
  const issue = T('userIssues').get(ctx.p('id'));
  if (!issue) throw notFound('Issue');
  const body = ctx.body ?? {};
  const status = toStr(body.status ?? body.Status);
  if (status && !['Open', 'Resolved'].includes(status)) throw badRequest('Status must be Open or Resolved.');
  if (status) issue.status = status;
  const feedback = toStr(body.feedback ?? body.Feedback);
  if (feedback || status === 'Resolved') issue.feedback = feedback || issue.feedback;
  issue.updatedAt = nowIso();
  logActivity({ serviceName: 'UserIssue', entityName: 'UserIssue', action: 'Issue updated', entityId: issue.id, programId: issue.programId, details: `${issue.issueNumber} → ${issue.status}`, by: by(ctx) });
  return issueView(issue);
}

function deleteIssue(ctx: Ctx): Row {
  const issue = T('userIssues').get(ctx.p('id'));
  if (!issue) throw notFound('Issue');
  T('userIssueMessages').removeWhere(message => Number(message.issueId) === Number(issue.id));
  T('userIssues').remove(issue.id);
  logActivity({ serviceName: 'UserIssue', entityName: 'UserIssue', action: 'Issue deleted', entityId: issue.id, programId: issue.programId, details: issue.issueNumber, by: by(ctx) });
  return { success: true };
}

// ---- issue chat (features/issues, ChatService) -------------------------------

/** The portal's ChatMessage model: senderType ADMIN|USER, attachmentFileName, userIssueId. */
function chatView(message: Row): Row {
  return {
    id: message.id,
    userIssueId: message.issueId,
    reportedIssueId: message.issueId,
    senderId: message.senderRole === 'Support' ? 'support' : 'customer',
    senderName: message.senderName,
    senderType: message.senderRole === 'Support' ? 'ADMIN' : 'USER',
    message: message.message,
    attachmentFileName: message.attachmentName || undefined,
    attachmentFilePath: message.attachmentData || undefined,
    attachmentContentType: message.attachmentData ? 'application/octet-stream' : undefined,
    attachmentFileSize: message.attachmentData ? Math.round((message.attachmentData.length * 3) / 4) : undefined,
    createdAt: message.createdAt,
    isRead: !!message.isRead,
  };
}

function chatIssue(ctx: Ctx): Row {
  const issue = T('userIssues').get(ctx.p('issueId'));
  if (!issue) throw notFound('Issue');
  return issue;
}

function chatMessages(ctx: Ctx): Row {
  chatIssue(ctx);
  const rows = sortBy(T('userIssueMessages').where(m => Number(m.issueId) === ctx.p('issueId')), m => m.id);
  const page = paginate(rows, ctx.n('pageOffset'), ctx.n('pageSize', 50));
  return { items: page.items.map(chatView), totalCount: page.totalCount };
}

async function sendChatMessage(ctx: Ctx): Promise<Row> {
  const body = ctx.body ?? {};
  const issueId = toNum(body.UserIssueId ?? body.userIssueId);
  const issue = T('userIssues').get(issueId);
  if (!issue) throw notFound('Issue');
  const message = toStr(body.Message ?? body.message);
  const attachment = ctx.file('AttachmentFile');
  if (!message && !attachment) throw badRequest('A message or an attachment is required.');
  const senderType = toStr(body.SenderType ?? body.senderType) || 'ADMIN';
  const row = T('userIssueMessages').insert({
    issueId: issue.id,
    senderRole: senderType.toUpperCase() === 'ADMIN' ? 'Support' : 'Customer',
    senderName: toStr(body.SenderName ?? body.senderName) || (senderType.toUpperCase() === 'ADMIN' ? 'Support Team' : issue.customerName),
    message,
    attachmentName: attachment ? attachment.name : '',
    attachmentData: attachment ? await fileDataUrl('AttachmentFile', ctx) : '',
    isRead: senderType.toUpperCase() === 'ADMIN', // support sees its own messages; customer ones stay unread
    createdAt: nowIso(),
  });
  issue.updatedAt = nowIso();
  return chatView(row);
}

/** receiverType is the side that reads: ADMIN marks the customer's messages read. */
function markChatRead(ctx: Ctx): null {
  const issue = chatIssue(ctx);
  const receiver = ctx.q('receiverType', 'ADMIN').toUpperCase();
  T('userIssueMessages')
    .where(m => Number(m.issueId) === issue.id)
    .forEach(m => {
      const fromCustomer = m.senderRole !== 'Support';
      if (receiver === 'ADMIN' ? fromCustomer : !fromCustomer) m.isRead = true;
    });
  return null;
}

function unreadChatCount(ctx: Ctx): number {
  const issue = chatIssue(ctx);
  const receiver = ctx.q('receiverType', 'ADMIN').toUpperCase();
  return T('userIssueMessages').where(
    m => Number(m.issueId) === issue.id && !m.isRead && (receiver === 'ADMIN' ? m.senderRole !== 'Support' : m.senderRole === 'Support'),
  ).length;
}

function unreadChatMessages(ctx: Ctx): Row[] {
  const issue = chatIssue(ctx);
  const receiver = ctx.q('receiverType', 'ADMIN').toUpperCase();
  return T('userIssueMessages')
    .where(m => Number(m.issueId) === issue.id && !m.isRead && (receiver === 'ADMIN' ? m.senderRole !== 'Support' : m.senderRole === 'Support'))
    .map(chatView);
}

function lastChatMessage(ctx: Ctx): Row {
  const issue = chatIssue(ctx);
  const rows = sortBy(T('userIssueMessages').where(m => Number(m.issueId) === issue.id), m => m.id);
  if (!rows.length) throw notFound('Chat message');
  return chatView(rows[rows.length - 1]);
}

function recentChatMessages(ctx: Ctx): Row[] {
  const issue = chatIssue(ctx);
  const rows = sortBy(T('userIssueMessages').where(m => Number(m.issueId) === issue.id), m => m.id);
  return rows.slice(-Math.max(1, ctx.n('count', 10))).reverse().map(chatView);
}

/** A real Blob (image/PDF bytes) so the browser's object-URL download works. */
function downloadChatAttachment(ctx: Ctx): Blob {
  const message = T('userIssueMessages').get(ctx.p('messageId'));
  if (!message || !message.attachmentData) throw notFound('Attachment');
  const [meta, data] = String(message.attachmentData).split(',');
  const mime = /^data:([^;]+)/.exec(meta)?.[1] ?? 'application/octet-stream';
  // Seed images are URL-encoded SVG data URLs; uploads arrive as base64.
  const bytes = /;base64/i.test(meta)
    ? Uint8Array.from(atob(data ?? ''), char => char.charCodeAt(0))
    : new TextEncoder().encode(decodeURIComponent(data ?? ''));
  return new Blob([bytes], { type: mime });
}

// ---- reconciliation (features/issues → Booking service) -----------------------

/**
 * GET user-booking-order/admin/reconciliation/{searchType}/{searchText}
 * searchType: orderNumber | transactionId | ticketNumber | phoneNo. Ascending by order
 * date — the page reverses the array and treats the last row as the newest match.
 */
function reconciliation(ctx: Ctx): Row[] {
  const searchType = ctx.params['searchType'];
  const text = toStr(ctx.params['searchText']).toLowerCase();
  if (!text) throw badRequest('A search text is required.');
  let orders = T('userBookingOrders').rows;
  switch (searchType) {
    case 'orderNumber':
      orders = orders.filter(order => String(order.orderNumber).toLowerCase().includes(text));
      break;
    case 'transactionId':
      orders = orders.filter(order => String(order.transactionId).toLowerCase().includes(text));
      break;
    case 'ticketNumber': {
      const orderIds = new Set(T('tickets').where(t => String(t.ticketNumber).toLowerCase().includes(text)).map(t => t.orderId));
      orders = orders.filter(order => orderIds.has(order.id));
      break;
    }
    case 'phoneNo': {
      const digits = text.replace(/\D/g, '');
      orders = orders.filter(order => String(order.customerPhone).replace(/\D/g, '').endsWith(digits));
      break;
    }
    default:
      throw badRequest('Unknown reconciliation search type.');
  }
  const programId = ctx.n('programId');
  if (programId > 0) orders = orders.filter(order => Number(order.programId) === programId);
  return sortBy(orders, order => order.id).map(order => {
    const event = firstByEventId(order.eventId);
    const settings = T('eventSettings').first(s => s.eventId === order.eventId);
    return {
      id: order.id,
      orderNumber: order.orderNumber,
      status: order.status,
      createdAt: order.createdAt,
      eventName: event?.name ?? '',
      eventStartDateTime: event?.startDateTime ?? '',
      // (sic) the portal reads this misspelled field
      ticketAvaiableFrom: event
        ? new Date(new Date(event.startDateTime).getTime() - toNum(settings?.ticketAvailableFromHour) * 60 * 60 * 1000).toISOString()
        : '',
      user: { name: order.customerName, email: customerEmail(order.customerName, order.customerPhone), phone: order.customerPhone },
      numberOfSeats: order.quantity,
      pricePerSeat: order.unitPrice,
      vat: order.vatAmount,
      platformCharge: order.serviceChargeAmount,
      discount: order.discountAmount,
      totalCharge: order.payableAmount,
      paymentTransactionId: order.transactionId,
      paymentInfo: paymentInfoJson(order),
    };
  });
}

// ---- promo codes & discounts (features/promo-management) ---------------------

const discountTypeName = (type: unknown): string => (toNum(type, 1) === 2 ? 'FixedAmount' : 'Percentage');
const appliedToName = (value: unknown): string => (toNum(value, 1) === 2 ? 'DiscountedPrice' : 'BasePrice');
const assignTypeName = (type: unknown): string => (toNum(type, 1) === 2 ? 'Gallery' : 'Event');

/** The promo row the list and the edit form read, with the computed status badge. */
function promoView(row: Row): Row {
  const events = T('events');
  return {
    ...row,
    discountType: discountTypeName(row.discountType),
    discountAppliedTo: appliedToName(row.discountAppliedTo),
    status: promoStatus({ startDate: row.startDateTime, endDate: row.endDateTime, usageLimit: row.totalUsageLimit, usedCount: row.usedCount, isActive: row.isActive }),
    assignTo: [
      {
        assignType: assignTypeName(row.assignType),
        programId: row.programId,
        promoCodeId: row.id,
        events: (row.eventIds ?? []).map((id: number) => events.get(id)).filter(Boolean).map((event: Row) => ({ id: event.id, name: event.name, venueId: event.venueId })),
        galleryIds: row.galleryIds ?? [],
        venueEventGalleryNames: row.venueEventGalleryNames ?? [],
      },
    ],
  };
}

function promoListView(ctx: Ctx): Row {
  let rows = searchRows(T('promoCodes').rows, ctx.q('search'), ['code', 'name']);
  const order = ctx.q('sortOrder', 'desc') === 'asc' ? 'asc' : 'desc';
  const field = ctx.q('sortBy', 'id');
  rows = sortBy(rows, row => row[field] ?? row.id, order === 'desc');
  const page = paginate(rows, ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(promoView), totalCount: page.totalCount };
}

function savePromoAssign(ctx: Ctx, row: Row): void {
  const assign = (ctx.body?.assignTo ?? [])[0] ?? {};
  row.assignType = toNum(assign.assignType, 1);
  row.programId = toNum(assign.programId, row.programId);
  row.eventIds = (assign.eventIds ?? []).map(Number);
  row.galleryIds = (assign.galleryIds ?? []).map(Number);
  row.venueEventGalleryNames = assign.venueEventGalleryNames ?? [];
}

function createPromo(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const code = toStr(body.code).toUpperCase();
  if (!code || !toStr(body.name)) throw badRequest('Promo code and name are required.');
  if (T('promoCodes').some(row => String(row.code).toUpperCase() === code)) throw badRequest('The promo code already exists.');
  const row = T('promoCodes').insert({
    code,
    name: toStr(body.name),
    programId: toNum(body.programId),
    discountType: toNum(body.discountType, 1),
    discountValue: toNum(body.discountValue),
    startDateTime: toStr(body.startDateTime),
    endDateTime: toStr(body.endDateTime),
    totalUsageLimit: toNum(body.totalUsageLimit),
    limitPerUser: toNum(body.limitPerUser, 1),
    usedCount: 0,
    discountAppliedTo: toNum(body.discountAppliedTo, 1),
    isActive: true,
    createdAt: nowIso(),
    createdBy: by(ctx),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  savePromoAssign(ctx, row);
  logActivity({ serviceName: 'PromoCode', entityName: 'PromoCode', action: 'Promo code created', entityId: row.id, programId: row.programId, details: row.code, by: by(ctx) });
  return promoView(row);
}

function getPromo(ctx: Ctx): Row {
  const row = T('promoCodes').get(ctx.p('id'));
  if (!row) throw notFound('Promo code');
  return promoView(row);
}

function updatePromo(ctx: Ctx): Row {
  const row = T('promoCodes').get(ctx.p('id'));
  if (!row) throw notFound('Promo code');
  const body = ctx.body ?? {};
  const code = toStr(body.code).toUpperCase();
  if (code && T('promoCodes').some(other => other.id !== row.id && String(other.code).toUpperCase() === code)) throw badRequest('The promo code already exists.');
  Object.assign(row, {
    code: code || row.code,
    name: toStr(body.name) || row.name,
    programId: toNum(body.programId, row.programId),
    discountType: toNum(body.discountType, row.discountType),
    discountValue: toNum(body.discountValue, row.discountValue),
    startDateTime: toStr(body.startDateTime) || row.startDateTime,
    endDateTime: toStr(body.endDateTime) || row.endDateTime,
    totalUsageLimit: toNum(body.totalUsageLimit, row.totalUsageLimit),
    limitPerUser: toNum(body.limitPerUser, row.limitPerUser),
    discountAppliedTo: toNum(body.discountAppliedTo, row.discountAppliedTo),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  savePromoAssign(ctx, row);
  logActivity({ serviceName: 'PromoCode', entityName: 'PromoCode', action: 'Promo code updated', entityId: row.id, programId: row.programId, details: row.code, by: by(ctx) });
  return promoView(row);
}

function deletePromo(ctx: Ctx): Row {
  const row = T('promoCodes').get(ctx.p('id'));
  if (!row) throw notFound('Promo code');
  T('promoCodes').remove(row.id);
  logActivity({ serviceName: 'PromoCode', entityName: 'PromoCode', action: 'Promo code deleted', entityId: row.id, programId: row.programId, details: row.code, by: by(ctx) });
  return { success: true };
}

/** The create/edit forms confirm with the user when a promo/discount already covers an event. */
function promoExists(ctx: Ctx): Row {
  const ids = ctx.query
    .getAll('eventIds')
    .flatMap(value => value.split(','))
    .map(value => Number(value.trim()))
    .filter(value => Number.isFinite(value) && value > 0);
  const exclude = ctx.n('promoCodeId');
  const found = T('promoCodes').some(
    row => row.id !== exclude && (row.eventIds ?? []).some((id: number) => ids.includes(Number(id))) && promoStatus({ startDate: row.startDateTime, endDate: row.endDateTime, usageLimit: row.totalUsageLimit, usedCount: row.usedCount }) !== 'Expired',
  );
  return { success: true, message: found ? 'Promo codes found for the given event IDs.' : 'No promo codes found for the given event IDs.' };
}

/** Discounts keep the same shape under `discountAssigns`. */
function discountView(row: Row): Row {
  const events = T('events');
  return {
    ...row,
    discountType: discountTypeName(row.discountType),
    status: promoStatus({ startDate: row.startDateTime, endDate: row.endDateTime, usageLimit: null, usedCount: 0, isActive: row.isActive }),
    discountAssigns: [
      {
        assignType: assignTypeName(row.discountAssignType),
        discountId: row.id,
        programId: row.programId,
        events: (row.eventIds ?? []).map((id: number) => events.get(id)).filter(Boolean).map((event: Row) => ({ id: event.id, name: event.name, venueId: event.venueId })),
        galleryIds: row.galleryIds ?? [],
        venueEventGalleryNames: row.venueEventGalleryNames ?? [],
      },
    ],
  };
}

function discountListView(ctx: Ctx): Row {
  let rows = searchRows(T('discounts').rows, ctx.q('search'), ['name']);
  const order = ctx.q('sortOrder', 'desc') === 'asc' ? 'asc' : 'desc';
  const field = ctx.q('sortBy', 'id');
  rows = sortBy(rows, row => row[field] ?? row.id, order === 'desc');
  const page = paginate(rows, ctx.n('pageOffset'), ctx.n('pageSize', 100));
  return { items: page.items.map(discountView), totalCount: page.totalCount };
}

function saveDiscountAssign(ctx: Ctx, row: Row): void {
  const assign = (ctx.body?.discountAssigns ?? [])[0] ?? {};
  row.discountAssignType = toNum(assign.assignType, 1);
  row.programId = toNum(assign.programId, row.programId);
  row.eventIds = (assign.eventIds ?? []).map(Number);
  row.galleryIds = (assign.galleryIds ?? []).map(Number);
  row.venueEventGalleryNames = assign.venueEventGalleryNames ?? [];
}

function createDiscount(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  if (!toStr(body.name)) throw badRequest('Discount name is required.');
  const row = T('discounts').insert({
    name: toStr(body.name),
    programId: toNum(body.programId),
    discountType: toNum(body.discountType, 1),
    discountValue: toNum(body.discountValue),
    startDateTime: toStr(body.startDateTime),
    endDateTime: toStr(body.endDateTime),
    isActive: true,
    createdAt: nowIso(),
    createdBy: by(ctx),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  saveDiscountAssign(ctx, row);
  logActivity({ serviceName: 'Discount', entityName: 'Discount', action: 'Discount created', entityId: row.id, programId: row.programId, details: row.name, by: by(ctx) });
  return discountView(row);
}

function getDiscount(ctx: Ctx): Row {
  const row = T('discounts').get(ctx.p('id'));
  if (!row) throw notFound('Discount');
  return discountView(row);
}

function updateDiscount(ctx: Ctx): Row {
  const row = T('discounts').get(ctx.p('id'));
  if (!row) throw notFound('Discount');
  const body = ctx.body ?? {};
  Object.assign(row, {
    name: toStr(body.name) || row.name,
    programId: toNum(body.programId, row.programId),
    discountType: toNum(body.discountType, row.discountType),
    discountValue: toNum(body.discountValue, row.discountValue),
    startDateTime: toStr(body.startDateTime) || row.startDateTime,
    endDateTime: toStr(body.endDateTime) || row.endDateTime,
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  saveDiscountAssign(ctx, row);
  logActivity({ serviceName: 'Discount', entityName: 'Discount', action: 'Discount updated', entityId: row.id, programId: row.programId, details: row.name, by: by(ctx) });
  return discountView(row);
}

function deleteDiscount(ctx: Ctx): Row {
  const row = T('discounts').get(ctx.p('id'));
  if (!row) throw notFound('Discount');
  T('discounts').remove(row.id);
  logActivity({ serviceName: 'Discount', entityName: 'Discount', action: 'Discount deleted', entityId: row.id, programId: row.programId, details: row.name, by: by(ctx) });
  return { success: true };
}

function discountExists(ctx: Ctx): Row {
  const ids = ctx.query
    .getAll('eventIds')
    .flatMap(value => value.split(','))
    .map(value => Number(value.trim()))
    .filter(value => Number.isFinite(value) && value > 0);
  const exclude = ctx.n('discountId');
  const found = T('discounts').some(
    row => row.id !== exclude && (row.eventIds ?? []).some((id: number) => ids.includes(Number(id))) && promoStatus({ startDate: row.startDateTime, endDate: row.endDateTime }) !== 'Expired',
  );
  return { success: true, message: found ? 'Discount found for the given event IDs.' : 'No discount found for the given event IDs.' };
}

// ---- admin users (features/users) --------------------------------------------

function adminUserView(row: Row): Row {
  return { ...row, isActive: !!row.isActive };
}

function adminUserByRef(ref: string): Row | undefined {
  return T('adminUsers').first(row => String(row.userId) === ref || String(row.id) === ref);
}

function adminUserList(ctx: Ctx): Row {
  const page = paginate(searchRows(T('adminUsers').rows, ctx.q('search'), ['name', 'email', 'phone', 'role']), ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(adminUserView), totalCount: page.totalCount };
}

function getAdminUser(ctx: Ctx): Row {
  const row = adminUserByRef(ctx.params['id']);
  if (!row) throw notFound('User');
  return adminUserView(row);
}

/** Payload from the Users page: roles[]/role, programs[]/programIds, phone "+880...". */
function createAdminUser(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  if (!toStr(body.name) || !toStr(body.email)) throw badRequest('Name and email are required.');
  const role = Array.isArray(body.roles) ? body.roles.join(',') : toStr(body.role);
  const programIds = Array.isArray(body.programs) ? body.programs.join(',') : toStr(body.programIds);
  const users = T('adminUsers');
  const row = users.insert({
    userId: `sandbox-admin-${pad(users.nextId(), 2)}`,
    name: toStr(body.name),
    email: toStr(body.email).toLowerCase(),
    phone: toStr(body.phone),
    role,
    programIds,
    isActive: body.isActive === undefined ? true : toBool(body.isActive, true),
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'AdminUsers', entityName: 'AdminUser', action: 'Admin user created', entityId: row.id, details: row.name, by: by(ctx) });
  return adminUserView(row);
}

function updateAdminUser(ctx: Ctx): Row {
  const row = adminUserByRef(ctx.params['id']);
  if (!row) throw notFound('User');
  const body = ctx.body ?? {};
  const role = Array.isArray(body.roles) ? body.roles.join(',') : toStr(body.role);
  const programIds = Array.isArray(body.programs) ? body.programs.join(',') : toStr(body.programIds);
  Object.assign(row, {
    name: toStr(body.name) || row.name,
    email: toStr(body.email) || row.email,
    phone: toStr(body.phone) || row.phone,
    role: role || row.role,
    programIds: programIds ?? row.programIds,
    isActive: body.isActive === undefined ? row.isActive : toBool(body.isActive, row.isActive),
  });
  logActivity({ serviceName: 'AdminUsers', entityName: 'AdminUser', action: 'Admin user updated', entityId: row.id, details: row.name, by: by(ctx) });
  return adminUserView(row);
}

function deleteAdminUser(ctx: Ctx): Row {
  const row = adminUserByRef(ctx.params['id']);
  if (!row) throw notFound('User');
  T('adminUsers').remove(row.id);
  logActivity({ serviceName: 'AdminUsers', entityName: 'AdminUser', action: 'Admin user deleted', entityId: row.id, details: row.name, by: by(ctx) });
  return { success: true };
}

const setUserFlag = (table: string, ctx: Ctx, value: boolean, entity: string): Row => {
  const row = T(table).first(r => String(r.userId) === ctx.params['id'] || String(r.id) === ctx.params['id']);
  if (!row) throw notFound(entity);
  row.isActive = value;
  logActivity({ serviceName: entity, entityName: entity, action: value ? `${entity} enabled` : `${entity} disabled`, entityId: row.id, details: row.name, by: by(ctx) });
  return { success: true };
};

/** set-password sends a temporary password by SMS in the real service; the demo keeps the row. */
const setPassword = (table: string, ctx: Ctx, entity: string): Row => {
  const row = T(table).first(r => String(r.userId) === (ctx.q('userId') || ctx.body?.userId) || String(r.id) === (ctx.q('userId') || ctx.body?.userId));
  if (!row) throw notFound(entity);
  logActivity({ serviceName: entity, entityName: entity, action: 'Password set', entityId: row.id, details: row.name, by: by(ctx) });
  return { success: true };
};

// ---- agent users (features/agent-user) ---------------------------------------

function agentUserList(ctx: Ctx): Row {
  const page = paginate(searchRows(T('agentUsers').rows, ctx.q('search'), ['name', 'phone', 'email', 'companyName']), ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(row => ({ ...row, isActive: !!row.isActive })), totalCount: page.totalCount };
}

function agentUserByRef(ref: string): Row | undefined {
  return T('agentUsers').first(row => String(row.userId) === ref || String(row.id) === ref);
}

function getAgentUser(ctx: Ctx): Row {
  const row = agentUserByRef(ctx.params['id']);
  if (!row) throw notFound('Agent user');
  return row;
}

function createAgentUser(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  if (!toStr(body.name) || !toStr(body.companyName)) throw badRequest('Name and company name are required.');
  const agents = T('agentUsers');
  const row = agents.insert({
    userId: `sandbox-agent-${pad(agents.nextId(), 2)}`,
    name: toStr(body.name),
    phone: toStr(body.phone),
    email: toStr(body.email).toLowerCase(),
    companyName: toStr(body.companyName),
    companyBranch: toStr(body.companyBranch),
    branchLocation: toStr(body.branchLocation),
    isActive: true,
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'AgentUser', entityName: 'AgentUser', action: 'Agent user created', entityId: row.id, details: row.name, by: by(ctx) });
  return row;
}

function updateAgentUser(ctx: Ctx): Row {
  const row = agentUserByRef(ctx.params['id']);
  if (!row) throw notFound('Agent user');
  const body = ctx.body ?? {};
  Object.assign(row, {
    name: toStr(body.name) || row.name,
    phone: toStr(body.phone) || row.phone,
    email: toStr(body.email) || row.email,
    companyName: toStr(body.companyName) || row.companyName,
    companyBranch: toStr(body.companyBranch) || row.companyBranch,
    branchLocation: toStr(body.branchLocation) || row.branchLocation,
  });
  return row;
}

function deleteAgentUser(ctx: Ctx): Row {
  const row = agentUserByRef(ctx.params['id']);
  if (!row) throw notFound('Agent user');
  T('agentUsers').remove(row.id);
  return { success: true };
}

// ---- ticket checkers (features/ticket-checker) -------------------------------

const checkerByRef = (ref: string): Row | undefined =>
  T('ticketCheckers').first(row => String(row.userId) === ref || String(row.id) === ref);

function checkerList(ctx: Ctx): Row {
  const page = paginate(searchRows(T('ticketCheckers').rows, ctx.q('search'), ['name', 'phone', 'email']), ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(row => ({ ...row, isActive: !!row.isActive })), totalCount: page.totalCount };
}

function getChecker(ctx: Ctx): Row {
  const row = checkerByRef(ctx.params['id']);
  if (!row) throw notFound('Ticket checker');
  return row;
}

function createChecker(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  if (!toStr(body.name) || !toStr(body.phone)) throw badRequest('Name and phone are required.');
  if (T('ticketCheckers').some(row => row.phone === toStr(body.phone))) throw badRequest('This phone number is already used by another checker.');
  const checkers = T('ticketCheckers');
  const row = checkers.insert({
    userId: `sandbox-checker-${pad(checkers.nextId(), 2)}`,
    name: toStr(body.name),
    phone: toStr(body.phone),
    email: toStr(body.email),
    isActive: true,
    createdAt: nowIso(),
  });
  logActivity({ serviceName: 'TicketChecker', entityName: 'TicketChecker', action: 'Ticket checker created', entityId: row.id, details: row.name, by: by(ctx) });
  return row;
}

function updateChecker(ctx: Ctx): Row {
  const row = checkerByRef(ctx.params['id']);
  if (!row) throw notFound('Ticket checker');
  const body = ctx.body ?? {};
  Object.assign(row, {
    name: toStr(body.name) || row.name,
    phone: toStr(body.phone) || row.phone,
    email: toStr(body.email) || row.email,
    isActive: body.isActive === undefined ? row.isActive : toBool(body.isActive, row.isActive),
  });
  logActivity({ serviceName: 'TicketChecker', entityName: 'TicketChecker', action: 'Ticket checker updated', entityId: row.id, details: row.name, by: by(ctx) });
  return row;
}

function deleteChecker(ctx: Ctx): Row {
  const row = checkerByRef(ctx.params['id']);
  if (!row) throw notFound('Ticket checker');
  T('ticketCheckers').remove(row.id);
  logActivity({ serviceName: 'TicketChecker', entityName: 'TicketChecker', action: 'Ticket checker deleted', entityId: row.id, details: row.name, by: by(ctx) });
  return { success: true };
}

function searchCheckers(ctx: Ctx): Row[] {
  ctx.allow('admin', 'event_manager'); // action-level [Authorize] on the backend search endpoint
  return T('ticketCheckers').where(row => String(row.name).toLowerCase().includes(ctx.q('name').toLowerCase()));
}

function searchCheckersBySub(ctx: Ctx): Row[] {
  const subs = ctx.q('sub').split(',').map(value => value.trim()).filter(Boolean);
  return T('ticketCheckers').where(row => subs.includes(String(row.userId)));
}

/** PUT /Users/change-password — the signed-in demo account changes its own password. */
function changeOwnPassword(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  const current = toStr(body.currentPassword ?? body.oldPassword ?? body.OldPassword);
  const next = toStr(body.newPassword ?? body.NewPassword ?? body.newPassword);
  // In the browser the session knows the phone; the check tool passes it in the body.
  const phone = ctx.account?.phone || toStr(body.phone);
  try {
    changePassword(phone, current, next);
  } catch {
    throw badRequest('The current password is wrong or the new password does not meet the policy.');
  }
  return { success: true };
}

// ---- landing page images (media-configuration + content-editor) ---------------

function landingList(): Row[] {
  return sortBy(T('landingPageImages').rows, row => row.id);
}

function getLanding(ctx: Ctx): Row {
  const row = T('landingPageImages').get(ctx.p('id'));
  if (!row) throw notFound('Landing page image');
  return row;
}

function landingFromForm(ctx: Ctx, previous?: Row): Row {
  const body = ctx.body ?? {};
  const published = body.isPublished === undefined ? (previous?.isPublished ?? false) : toBool(body.isPublished, false);
  return {
    title: toStr(body.title) || previous?.title || '',
    description: toStr(body.description) || previous?.description || '',
    actionUrl: toStr(body.actionUrl) || previous?.actionUrl || '',
    type: toStr(body.type) || previous?.type || '',
    displayOrder: toNum(body.displayOrder, previous?.displayOrder ?? 1),
    isPublished: published,
  };
}

async function createLanding(ctx: Ctx): Promise<Row> {
  const row = landingFromForm(ctx);
  if (!row.type) throw badRequest('A landing page type is required.');
  const imageUrl = await fileDataUrl('imageFile', ctx);
  const created = T('landingPageImages').insert({
    ...row,
    imageUrl,
    createdAt: nowIso(),
    createdBy: by(ctx),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  logActivity({ serviceName: 'LandingPageImage', entityName: 'LandingPageImage', action: 'Landing page image created', entityId: created.id, details: `${created.type} ${created.title}`.trim(), by: by(ctx) });
  return created;
}

async function updateLanding(ctx: Ctx): Promise<Row> {
  const row = T('landingPageImages').get(ctx.p('id'));
  if (!row) throw notFound('Landing page image');
  Object.assign(row, landingFromForm(ctx, row), { updatedAt: nowIso(), updatedBy: by(ctx) });
  const imageUrl = await fileDataUrl('imageFile', ctx);
  if (imageUrl) row.imageUrl = imageUrl;
  logActivity({ serviceName: 'LandingPageImage', entityName: 'LandingPageImage', action: 'Landing page image updated', entityId: row.id, details: `${row.type} ${row.title}`.trim(), by: by(ctx) });
  return row;
}

function deleteLanding(ctx: Ctx): Row {
  const row = T('landingPageImages').get(ctx.p('id'));
  if (!row) throw notFound('Landing page image');
  T('landingPageImages').remove(row.id);
  return { success: true };
}

const setLandingPublished = (ctx: Ctx, value: boolean): Row => {
  const row = T('landingPageImages').get(ctx.p('id'));
  if (!row) throw notFound('Landing page image');
  row.isPublished = value;
  row.updatedAt = nowIso();
  row.updatedBy = by(ctx);
  return row;
};

/** A copy of the row, unpublished and appended after the type's current order. */
function duplicateLanding(ctx: Ctx): Row {
  const row = T('landingPageImages').get(ctx.p('id'));
  if (!row) throw notFound('Landing page image');
  const maxOrder = Math.max(0, ...T('landingPageImages').where(other => other.type === row.type).map(other => other.displayOrder));
  const copy = T('landingPageImages').insert({
    ...row,
    id: undefined,
    title: row.title ? `${row.title} (Copy)` : '',
    displayOrder: maxOrder + 1,
    isPublished: false,
    createdAt: nowIso(),
    createdBy: by(ctx),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  return copy;
}

/** Swap the displayOrder values of two rows of one type (drag & drop reorder). */
function landingDisplayOrder(ctx: Ctx): Row[] {
  const type = ctx.params['type'];
  const first = toNum(ctx.params['order1']);
  const second = toNum(ctx.params['order2']);
  const rows = T('landingPageImages').where(row => row.type === type);
  const firstRow = rows.find(row => row.displayOrder === first);
  const secondRow = rows.find(row => row.displayOrder === second);
  if (firstRow && secondRow) {
    firstRow.displayOrder = second;
    secondRow.displayOrder = first;
  }
  return rows;
}

/** Gallery Page save: one uploaded image per segment slot (6 + 4 rows). */
async function addGalleryImages(ctx: Ctx): Promise<Row[]> {
  const body = ctx.body ?? {};
  const created: Row[] = [];
  const segments: [string, string, string, number][] = [
    ['Gallery_Page_Segment_1', 'FirstSegmentTitle', 'FirstSegmentImageFiles', 6],
    ['Gallery_Page_Segment_2', 'SecondSegmentTitle', 'SecondSegmentImageFiles', 4],
  ];
  const title = toStr(body.FirstSegmentTitle) || toStr(body.SecondSegmentTitle);
  // The interceptor keeps one file per field name, so every slot of a segment reuses it.
  const image = await fileDataUrl('FirstSegmentImageFiles', ctx) || await fileDataUrl('SecondSegmentImageFiles', ctx);
  for (const [type, , , slots] of segments) {
    for (let slot = 1; slot <= slots; slot += 1) {
      created.push(T('landingPageImages').insert({
        type,
        title: title || type.replace(/_/g, ' '),
        description: '',
        actionUrl: '',
        imageUrl: image,
        displayOrder: slot,
        isPublished: false,
        createdAt: nowIso(),
        createdBy: by(ctx),
        updatedAt: nowIso(),
        updatedBy: by(ctx),
      }));
    }
  }
  logActivity({ serviceName: 'LandingPageImage', entityName: 'LandingPageImage', action: 'Gallery page images added', entityId: created[0]?.id, details: title, by: by(ctx) });
  return created;
}

// ---- header/footer, social media, notices, ticket pricing, currency -----------

function getHeaderFooter(): Row[] {
  const row = T('headerFooter').first(() => true);
  return row ? [row] : [];
}

async function updateHeaderFooter(ctx: Ctx): Promise<Row> {
  const row = T('headerFooter').first(() => true) ?? T('headerFooter').insert({ id: 1 });
  const body = ctx.body ?? {};
  Object.assign(row, {
    facebookUrl: toStr(body.facebookUrl) || row.facebookUrl,
    instagramUrl: toStr(body.instagramUrl) || row.instagramUrl,
    linkedInUrl: toStr(body.linkedInUrl) || row.linkedInUrl,
    twitterUrl: toStr(body.twitterUrl) || row.twitterUrl,
    title: toStr(body.title) || row.title,
    phoneNumber: toStr(body.phoneNumber) || row.phoneNumber,
    email: toStr(body.email) || row.email,
    officeAddress: toStr(body.officeAddress) || row.officeAddress,
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  // The page uploads the images as files named after the fields they fill.
  for (const field of ['brandImageUrl', 'poweredByImageUrl'] as const) {
    const image = await fileDataUrl(field, ctx);
    if (image) row[field] = image;
  }
  return row;
}

function getSocialMedia(): Row[] {
  const row = T('socialMediaSettings').first(() => true);
  return row ? [row] : [];
}

/** The page sends {facebookUrl, instagramUrl, linkedinUrl, twitterUrl} (lowercase 'linkedin'). */
function updateSocialMedia(ctx: Ctx): Row {
  const row = T('socialMediaSettings').first(() => true) ?? T('socialMediaSettings').insert({ id: 1 });
  const body = ctx.body ?? {};
  Object.assign(row, {
    facebookUrl: toStr(body.facebookUrl) || row.facebookUrl,
    instagramUrl: toStr(body.instagramUrl) || row.instagramUrl,
    linkedInUrl: toStr(body.linkedinUrl) || row.linkedInUrl,
    twitterUrl: toStr(body.twitterUrl) || row.twitterUrl,
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  return row;
}

function noticeList(ctx: Ctx): Row[] {
  void ctx;
  return sortBy(T('generalNotices').rows, row => row.id);
}

function publicNoticeList(): Row[] {
  return sortBy(T('generalNotices').rows, row => row.id).filter(row => row.isPublished);
}

function getNotice(ctx: Ctx): Row {
  const row = T('generalNotices').get(ctx.p('id'));
  if (!row) throw notFound('Notice');
  return row;
}

function saveNoticeFields(ctx: Ctx, previous?: Row): Row {
  const body = ctx.body ?? {};
  return {
    programId: toNum(body.programId, previous?.programId ?? 0),
    description: toStr(body.description) || previous?.description || '',
    startDateTime: toStr(body.startDateTime) || previous?.startDateTime || '',
    endDateTime: toStr(body.endDateTime) || previous?.endDateTime || '',
    isPublished: body.isPublished === undefined ? previous?.isPublished ?? false : toBool(body.isPublished, false),
  };
}

function createNotice(ctx: Ctx): Row {
  const row = T('generalNotices').insert({ ...saveNoticeFields(ctx), createdAt: nowIso(), createdBy: by(ctx), updatedAt: nowIso(), updatedBy: by(ctx) });
  logActivity({ serviceName: 'GeneralNotice', entityName: 'GeneralNotice', action: 'Notice created', entityId: row.id, programId: row.programId, by: by(ctx) });
  return row;
}

function updateNotice(ctx: Ctx): Row {
  const row = T('generalNotices').get(ctx.p('id'));
  if (!row) throw notFound('Notice');
  Object.assign(row, saveNoticeFields(ctx, row), { updatedAt: nowIso(), updatedBy: by(ctx) });
  logActivity({ serviceName: 'GeneralNotice', entityName: 'GeneralNotice', action: 'Notice updated', entityId: row.id, programId: row.programId, by: by(ctx) });
  return row;
}

function deleteNotice(ctx: Ctx): Row {
  const row = T('generalNotices').get(ctx.p('id'));
  if (!row) throw notFound('Notice');
  T('generalNotices').remove(row.id);
  return { success: true };
}

function ticketPricingView(row: Row): Row {
  return { ...row, attributes: (row.attributes ?? []).map((attribute: Row) => ({ ...attribute, ticketPricingId: row.id })) };
}

function ticketPricingList(ctx: Ctx): Row {
  const page = paginate(searchRows(T('ticketPricing').rows, ctx.q('search'), ['programName', 'venueName']), ctx.n('pageOffset'), ctx.n('pageSize', 10));
  return { items: page.items.map(ticketPricingView), totalCount: page.totalCount };
}

function getTicketPricing(ctx: Ctx): Row {
  const row = T('ticketPricing').get(ctx.p('id'));
  if (!row) throw notFound('Ticket pricing');
  return ticketPricingView(row);
}

/** Attribute ids are unique across the table (the backend holds one attribute sequence). */
function nextAttributeId(): number {
  return Math.max(0, ...T('ticketPricing').rows.flatMap(row => (row.attributes ?? []).map((attribute: Row) => Number(attribute.id)))) + 1;
}

function createTicketPricing(ctx: Ctx): Row {
  const body = ctx.body ?? {};
  if (!toStr(body.programName) || !toStr(body.venueName)) throw badRequest('Program and venue are required.');
  const row = T('ticketPricing').insert({
    programName: toStr(body.programName),
    venueName: toStr(body.venueName),
    isPublished: body.isPublished === undefined ? true : toBool(body.isPublished, true),
    attributes: [],
    createdAt: nowIso(),
    createdBy: by(ctx),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  row.attributes = (body.attributes ?? []).map((attribute: Row) => ({
    id: nextAttributeId(),
    ticketPricingId: row.id,
    attributeName: toStr(attribute.attributeName),
    attributePrice: toNum(attribute.attributePrice),
  }));
  logActivity({ serviceName: 'TicketPricing', entityName: 'TicketPricing', action: 'Ticket pricing created', entityId: row.id, details: `${row.programName} — ${row.venueName}`, by: by(ctx) });
  return ticketPricingView(row);
}

function updateTicketPricing(ctx: Ctx): Row {
  const row = T('ticketPricing').get(ctx.p('id'));
  if (!row) throw notFound('Ticket pricing');
  const body = ctx.body ?? {};
  Object.assign(row, {
    programName: toStr(body.programName) || row.programName,
    venueName: toStr(body.venueName) || row.venueName,
    isPublished: body.isPublished === undefined ? row.isPublished : toBool(body.isPublished, row.isPublished),
    updatedAt: nowIso(),
    updatedBy: by(ctx),
  });
  if (body.attributes !== undefined) {
    row.attributes = (body.attributes ?? []).map((attribute: Row) => ({
      id: Number(attribute.id) > 0 ? Number(attribute.id) : nextAttributeId(),
      ticketPricingId: row.id,
      attributeName: toStr(attribute.attributeName),
      attributePrice: toNum(attribute.attributePrice),
    }));
  }
  logActivity({ serviceName: 'TicketPricing', entityName: 'TicketPricing', action: 'Ticket pricing updated', entityId: row.id, details: `${row.programName} — ${row.venueName}`, by: by(ctx) });
  return ticketPricingView(row);
}

function deleteTicketPricing(ctx: Ctx): Row {
  const row = T('ticketPricing').get(ctx.p('id'));
  if (!row) throw notFound('Ticket pricing');
  T('ticketPricing').remove(row.id);
  return { success: true };
}

const setPricingPublished = (ctx: Ctx, value: boolean): Row => {
  const row = T('ticketPricing').get(ctx.p('id'));
  if (!row) throw notFound('Ticket pricing');
  row.isPublished = value;
  return row;
};

function deletePricingAttribute(ctx: Ctx): Row {
  const attributeId = ctx.p('attributeId');
  const pricing = T('ticketPricing').rows.find(row => (row.attributes ?? []).some((entry: Row) => entry.id === attributeId));
  if (!pricing) throw notFound('Ticket pricing');
  pricing.attributes = pricing.attributes.filter((entry: Row) => entry.id !== attributeId);
  return { success: true };
}

// ---- registration -------------------------------------------------------------

export function registerSupportUsersSiteRoutes(): void {
  // Issues + chat: UserIssueController / UserIssueChatController (Admin + CustomerSupportAdmin).
  // Both the UserIssue service and the Admin service expose these routes, so they are answered on either.
  const support = ROLES.ADMIN_SUPPORT;
  const issueEndpoints: [Method, string, (ctx: Ctx) => unknown][] = [
    ['GET', '/user-issue', listIssues],
    ['POST', '/user-issue', createIssue],
    ['GET', '/user-issue/user/:userId', issuesByUser],
    ['GET', '/user-issue/user-detail/:orderId', issueByOrder],
    ['GET', '/user-issue/#id', getIssue],
    ['PUT', '/user-issue/#id', updateIssue],
    ['DELETE', '/user-issue/#id', deleteIssue],
    ['POST', '/user-issue-chat/send', sendChatMessage],
    ['GET', '/user-issue-chat/message/#messageId/attachment/download', downloadChatAttachment],
    ['GET', '/user-issue-chat/#issueId/messages', chatMessages],
    ['GET', '/user-issue-chat/#issueId/unread-count', unreadChatCount],
    ['GET', '/user-issue-chat/#issueId/unread/count', unreadChatCount],
    ['GET', '/user-issue-chat/#issueId/unread', unreadChatMessages],
    ['POST', '/user-issue-chat/#issueId/mark-read', markChatRead],
    ['GET', '/user-issue-chat/#issueId/last', lastChatMessage],
    ['GET', '/user-issue-chat/#issueId/recent', recentChatMessages],
  ];
  for (const service of ['userissue', 'admin'] as const) {
    for (const [method, pattern, handler] of issueEndpoints) route(service, method, pattern, support, handler);
  }

  // Reconciliation: UserBookingOrderController (AuthScheme.Admin — any portal role).
  route('booking', 'GET', '/user-booking-order/admin/reconciliation/:searchType/:searchText', ROLES.ALL, reconciliation);

  // Promo codes & discounts: PromoCodeController / DiscountController (Admin only).
  const admin = ROLES.ADMIN;
  route('admin', 'GET', '/promo-codes/exists', admin, promoExists);
  route('admin', 'GET', '/promo-codes', admin, promoListView);
  route('admin', 'POST', '/promo-codes', admin, createPromo);
  route('admin', 'GET', '/promo-codes/#id', admin, getPromo);
  route('admin', 'PUT', '/promo-codes/#id', admin, updatePromo);
  route('admin', 'DELETE', '/promo-codes/#id', admin, deletePromo);
  route('admin', 'GET', '/discount/exists', admin, discountExists);
  route('admin', 'GET', '/discount', admin, discountListView);
  route('admin', 'POST', '/discount', admin, createDiscount);
  route('admin', 'GET', '/discount/#id', admin, getDiscount);
  route('admin', 'PUT', '/discount/#id', admin, updateDiscount);
  route('admin', 'DELETE', '/discount/#id', admin, deleteDiscount);

  // Regular admin users: AdminUsersController (Admin only).
  route('admin', 'POST', '/admin-users/set-password', admin, ctx => setPassword('adminUsers', ctx, 'User'));
  route('admin', 'POST', '/admin-users/disable/:id', admin, ctx => setUserFlag('adminUsers', ctx, false, 'User'));
  route('admin', 'POST', '/admin-users/enable/:id', admin, ctx => setUserFlag('adminUsers', ctx, true, 'User'));
  route('admin', 'GET', '/admin-users', admin, adminUserList);
  route('admin', 'POST', '/admin-users', admin, createAdminUser);
  route('admin', 'GET', '/admin-users/:id', admin, getAdminUser);
  route('admin', 'PUT', '/admin-users/:id', admin, updateAdminUser);
  route('admin', 'DELETE', '/admin-users/:id', admin, deleteAdminUser);

  // Agent users: AgentUserController (no [Authorize] — any authenticated portal role).
  route('admin', 'POST', '/agent-users/set-password', ROLES.ALL, ctx => setPassword('agentUsers', ctx, 'Agent user'));
  route('admin', 'POST', '/agent-users/disable/:id', ROLES.ALL, ctx => setUserFlag('agentUsers', ctx, false, 'Agent user'));
  route('admin', 'POST', '/agent-users/enable/:id', ROLES.ALL, ctx => setUserFlag('agentUsers', ctx, true, 'Agent user'));
  route('admin', 'GET', '/agent-users', ROLES.ALL, agentUserList);
  route('admin', 'POST', '/agent-users', ROLES.ALL, createAgentUser);
  route('admin', 'GET', '/agent-users/:id', ROLES.ALL, getAgentUser);
  route('admin', 'PUT', '/agent-users/:id', ROLES.ALL, updateAgentUser);
  route('admin', 'DELETE', '/agent-users/:id', ROLES.ALL, deleteAgentUser);

  // Ticket checkers: TicketCheckerController (Admin + EventManager + TicketManager + BCBPersonnel).
  const checkerRoles: Role[] = ROLES.EVENT_ACCESS;
  route('admin', 'GET', '/ticket-checker/search', checkerRoles, searchCheckers);
  route('admin', 'GET', '/ticket-checker/search-by-userid', checkerRoles, searchCheckersBySub);
  route('admin', 'PUT', '/ticket-checker/change-password', checkerRoles, changeOwnPassword);
  route('admin', 'POST', '/ticket-checker/set-password', checkerRoles, ctx => setPassword('ticketCheckers', ctx, 'Ticket checker'));
  route('admin', 'POST', '/ticket-checker/disable/:id', checkerRoles, ctx => setUserFlag('ticketCheckers', ctx, false, 'Ticket checker'));
  route('admin', 'POST', '/ticket-checker/enable/:id', checkerRoles, ctx => setUserFlag('ticketCheckers', ctx, true, 'Ticket checker'));
  route('admin', 'GET', '/ticket-checker', checkerRoles, checkerList);
  route('admin', 'POST', '/ticket-checker', checkerRoles, createChecker);
  route('admin', 'GET', '/ticket-checker/:id', checkerRoles, getChecker);
  route('admin', 'PUT', '/ticket-checker/:id', checkerRoles, updateChecker);
  route('admin', 'DELETE', '/ticket-checker/:id', checkerRoles, deleteChecker);

  // Landing page images: LandingPageImageController (Admin + EventManager).
  const site = ROLES.ADMIN_EVENT;
  route('admin', 'GET', '/landing-page-image/public', site, () => landingList().filter(row => row.isPublished));
  route('admin', 'POST', '/landing-page-image/add-gallery-image', site, addGalleryImages);
  route('admin', 'PUT', '/landing-page-image/publish/#id', site, ctx => setLandingPublished(ctx, true));
  route('admin', 'PUT', '/landing-page-image/unpublish/#id', site, ctx => setLandingPublished(ctx, false));
  route('admin', 'PUT', '/landing-page-image/duplicate/#id', site, duplicateLanding);
  route('admin', 'PUT', '/landing-page-image/display-order/:type/:order1/:order2', site, landingDisplayOrder);
  route('admin', 'GET', '/landing-page-image', site, () => landingList());
  route('admin', 'POST', '/landing-page-image', site, createLanding);
  route('admin', 'GET', '/landing-page-image/#id', site, getLanding);
  route('admin', 'PUT', '/landing-page-image/#id', site, updateLanding);
  route('admin', 'DELETE', '/landing-page-image/#id', site, deleteLanding);

  // Header & footer: HeaderFooterController (no [Authorize] — any authenticated role).
  route('admin', 'GET', '/header-footer', ROLES.ALL, getHeaderFooter);
  route('admin', 'PUT', '/header-footer', ROLES.ALL, updateHeaderFooter);

  // Social media settings: SocialMediaSettingsController (Admin only).
  route('admin', 'GET', '/social-media-settings', admin, getSocialMedia);
  route('admin', 'PUT', '/social-media-settings', admin, updateSocialMedia);

  // General notices: GeneralNoticeController (Admin + EventManager).
  route('admin', 'GET', '/general-notice/public', site, publicNoticeList);
  route('admin', 'GET', '/general-notice', site, noticeList);
  route('admin', 'POST', '/general-notice', site, createNotice);
  route('admin', 'GET', '/general-notice/#id', site, getNotice);
  route('admin', 'PUT', '/general-notice/#id', site, updateNotice);
  route('admin', 'DELETE', '/general-notice/#id', site, deleteNotice);

  // Ticket pricing content: TicketPricingController (no [Authorize] — any authenticated role).
  route('admin', 'GET', '/ticket-pricing/list', ROLES.ALL, () => T('ticketPricing').rows.map(ticketPricingView));
  route('admin', 'PUT', '/ticket-pricing/publish/#id', ROLES.ALL, ctx => setPricingPublished(ctx, true));
  route('admin', 'PUT', '/ticket-pricing/unpublish/#id', ROLES.ALL, ctx => setPricingPublished(ctx, false));
  route('admin', 'DELETE', '/ticket-pricing/attribute/#attributeId', ROLES.ALL, deletePricingAttribute);
  route('admin', 'GET', '/ticket-pricing', ROLES.ALL, ticketPricingList);
  route('admin', 'POST', '/ticket-pricing', ROLES.ALL, createTicketPricing);
  route('admin', 'GET', '/ticket-pricing/#id', ROLES.ALL, getTicketPricing);
  route('admin', 'PUT', '/ticket-pricing/#id', ROLES.ALL, updateTicketPricing);
  route('admin', 'DELETE', '/ticket-pricing/#id', ROLES.ALL, deleteTicketPricing);

  // Currency: CurrencyController (no [Authorize] — any authenticated role).
  route('admin', 'GET', '/currency', ROLES.ALL, () => T('currencies').rows);

  // Portal users (auth module change-password page keeps the Cognito flow; this is the REST twin).
  route('admin', 'PUT', '/Users/change-password', ROLES.ALL, changeOwnPassword);
}
