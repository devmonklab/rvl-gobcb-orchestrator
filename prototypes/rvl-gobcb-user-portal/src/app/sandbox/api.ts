// SANDBOX-ONLY. The fake server: one route table for every call the portal makes.
// No Angular and no DOM here, so sandbox-tools/selfcheck.mjs can drive it in Node.
import {
  HOUR, OTP, State, availabilityOf, checkPromo, createOrder, discountFor, eventById, iso, load, nextId,
  save, seatsOf, seed, settingsOf, settle, ticketsAvailableFrom, timesOf, venueOf,
} from './db';

export interface Reply {
  status: number;
  body?: any;
  /** A file the browser has to build (ticket, zip, invoice, attachment). */
  file?: { kind: 'ticket' | 'tickets' | 'invoice' | 'attachment'; data: any };
}

interface Ctx {
  state: State;
  user: any;
  body: any;
  query: URLSearchParams;
  params: string[];
}

class Fail extends Error {
  constructor(readonly status: number, readonly error: any) {
    super(error.title ?? error.status_message);
  }
}
const bad = (message: string, status = 400): never => {
  throw new Fail(status, { title: message, status_message: message, status });
};

const phoneKey = (value: string): string => String(value ?? '').replace(/\D/g, '').slice(-10);

// ── Catalogue shapes ─────────────────────────────────────────────────────────

function homeEvent(event: any, state: State): any {
  const { start, end } = timesOf(event, state);
  const venue = venueOf(event);
  return {
    id: event.id,
    eventId: event.eventId,
    eventName: event.name,
    programId: event.programId,
    bannerImage: event.eventCoverImage,
    eventStartDateTime: start,
    eventEndDateTime: end,
    ticketSellingStartDateTime: iso(new Date(state.createdAt).getTime() - 24 * HOUR),
    ticketSellingStopDateTime: iso(new Date(start).getTime() - 6 * HOUR),
    ticketAvailabilityStartDateTime: ticketsAvailableFrom(event, state),
    minimumPrice: Math.min(...(Object.values(event.prices) as number[])),
    availabilityStatus: availabilityOf(event, state),
    segments: event.segments.map((s: any) => ({ ...s, startDateTime: start, endDateTime: end })),
    venue: { id: venue.id, name: venue.name, location: venue.location },
    ...settingsOf(event),
  };
}

function venueDetails(event: any, state: State): any {
  const max = settingsOf(event).allowableMaximumSeatPerOrder;
  const level = (l: any) => ({
    id: l.id,
    name: l.name,
    svgKey: l.svgKey,
    isSeatMapped: l.isSeatMapped,
    hasSeats: l.hasSeats,
    pricePerSeat: event.prices[l.id],
    availableCapacity: Math.min(max, seatsOf(event, l.id, state).remaining),
  });
  const galleries = seed.galleries
    .filter((g: any) => g.venueId === event.venueId)
    .map((g: any) => ({
      id: g.id,
      name: g.name,
      svgKey: g.svgKey,
      isSeatMapped: g.isSeatMapped,
      galleryBlocks: seed.blocks
        .filter((b: any) => b.venueGalleryId === g.id)
        .map((b: any) => ({
          id: b.id,
          name: b.name,
          svgKey: b.svgKey,
          isSeatMapped: b.isSeatMapped,
          blockLevels: seed.levels.filter((l: any) => l.galleryBlockId === b.id && event.prices[l.id]).map(level),
        }))
        .filter((b: any) => b.blockLevels.length),
    }))
    .filter((g: any) => g.galleryBlocks.length);
  const venue = venueOf(event);
  return {
    ...homeEvent(event, state),
    venue: { ...venue, venueGalleries: galleries },
    eventSettings: { id: event.id, eventId: event.id, programId: event.programId, ...settingsOf(event) },
  };
}

// ── Orders and tickets ───────────────────────────────────────────────────────

const ticketStatus = (order: any): string => (order.status === 'Requested' || order.status === 'Generated' ? order.status : 'Active');

export function bookedTickets(order: any, state: State = load()): any {
  const event = eventById(order.eventNumericId);
  const venue = venueOf(event);
  const gallery = seed.galleries.find((g: any) => g.id === order.galleryId);
  const block = seed.blocks.find((b: any) => b.id === order.blockId);
  const level = seed.levels.find((l: any) => l.id === order.levelId);
  const gate = seed.gates.find((g: any) => g.blockLevelId === order.levelId);
  const info = order.paymentInfo ? JSON.parse(order.paymentInfo).data : null;
  const { start, end } = timesOf(event, state);
  return {
    ...order,
    eventId: event.eventId,
    seats: order.seats.join(','),
    hasSeats: order.seats.length > 0,
    tickets: order.tickets.map((t: any) => ({
      ...t,
      bookingOrderId: order.id,
      bookingOrderPublicId: order.publicId,
      galleryId: order.galleryId,
      blockId: order.blockId,
      levelId: order.levelId,
      status: ticketStatus(order),
      oneIdSync: !!order.oneIdSynced,
      createdAt: order.createdAt,
    })),
    eventDetails: homeEvent(event, state),
    venueDetails: {
      venueName: venue.name,
      gallery: gallery.name,
      block: block.name,
      level: level.name,
      entryGate: gate?.name ?? '',
      miniGate: '',
    },
    eventStartDateTime: start,
    eventEndDateTime: end,
    paymentMethod: info?.payment_method ?? '',
    transactionId: info?.txn_id ?? '',
    isVatInclusive: false,
    vatIncludedBasePricePerSeat: order.pricePerSeat,
  };
}

function bookingRow(order: any, state: State): any {
  const event = eventById(order.eventNumericId);
  const { start, end } = timesOf(event, state);
  return {
    publicId: order.publicId,
    eventName: event.name,
    eventStartDateTime: start,
    eventEndDateTime: end,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    status: order.status,
    numberOfSeats: order.numberOfSeats,
    oneIdSync: !!order.oneIdSynced,
    oneIdUserId: order.oneIdUserId,
  };
}

const myOrder = ({ state, user }: Ctx, publicId: string): any =>
  state.orders.find((o) => o.publicId === publicId && o.userId === user.user_id) ?? bad('Booking not found', 404);

function myTicket({ state, user }: Ctx, ticketNumber: string): { order: any; ticket: any } {
  for (const order of state.orders.filter((o) => o.userId === user.user_id)) {
    const ticket = order.tickets.find((t: any) => t.ticketNumber === ticketNumber);
    if (ticket) return { order, ticket };
  }
  return bad('Ticket not found', 404);
}

// ── Users ────────────────────────────────────────────────────────────────────

function profile(user: any): any {
  const verification = { verification_id: user.verification_id, verification_type: user.verification_type };
  return {
    user_data: {
      user_id: user.user_id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      address: user.address,
      dob: user.dob,
      role: 'user',
      verified: true,
      isProfileCompleted: user.isProfileCompleted,
      registration_datetime: user.registration_datetime,
      temp_user_id: user.user_id,
      one_id: user.one_id,
      sso_provider: user.sso_provider,
      nonsensitive_data: { ekyc: { verified: false, data: null }, verification },
      sensitive_data: { ekyc: null, payment: { verified: false, id: '' }, verification },
    },
  };
}

function newUser(data: any): any {
  return {
    address: 'n/a',
    dob: '1900-01-01',
    verification_type: 'mobile',
    verification_id: '0123456789',
    isProfileCompleted: 'false',
    registration_datetime: iso(),
    ...data,
  };
}

// ── Support ──────────────────────────────────────────────────────────────────

export function addMessage(state: State, data: any): any {
  const message = { id: nextId(state), isRead: false, isDeleted: false, createdAt: iso(), ...data };
  state.messages.push(message);
  return message;
}

export const ADMIN_REPLIES = [
  'Thank you for reaching out. We have found your order and are checking it now.',
  'We have confirmed the payment on our side. Your tickets are safe.',
  'We have passed this to the ticketing team and will update you here shortly.',
];

/** The scripted support agent's answer to the buyer's latest message. */
export function adminReply(issueId: number): any {
  const state = load();
  const sent = state.messages.filter((m) => m.userIssueId === issueId && m.senderType === 'ADMIN').length;
  const message = addMessage(state, {
    userIssueId: issueId,
    senderType: 'ADMIN',
    senderId: 'sandbox-admin',
    senderName: 'GOBCB Support',
    message: ADMIN_REPLIES[sent % ADMIN_REPLIES.length],
  });
  save(state);
  return message;
}

function issueDetail(issue: any, state: State): any {
  const order = state.orders.find((o) => o.publicId === issue.publicOrderId);
  return { ...issue, eventName: eventById(order.eventNumericId).name, paymentInfo: order.paymentInfo };
}

// ── Routes ───────────────────────────────────────────────────────────────────

type Route = [method: string, pattern: RegExp, handler: (ctx: Ctx) => any, needsUser?: boolean];

const published = () => seed.events;
const images = (types: string[]) => seed.landingPageImages.filter((i: any) => types.includes(i.type));
// The portal reads every picture and text block from one list and filters it by type.
const landing = () => seed.landingPageImages.map((i: any) => ({ ...i, thumbnailUrl: i.thumbnailUrl || i.imageUrl }));

const ROUTES: Route[] = [
  // Identity
  ['POST', /^\/user\/register-cached$/, ({ state, body }) => {
    if (state.users.some((u) => phoneKey(u.phone) === phoneKey(body.phone))) bad('This phone number is already registered');
    if (state.users.some((u) => u.email.toLowerCase() === String(body.email).toLowerCase())) bad('This email is already registered');
    const id = `sandbox-user-${nextId(state)}`;
    state.pending = [...state.pending.filter((p) => phoneKey(p.phone) !== phoneKey(body.phone)), { ...body, user_id: id }];
    return { user_id: id, status_message: 'success' };
  }],
  ['POST', /^\/otp\/send-otp$/, () => ({ status_message: 'OTP sent' })],
  ['POST', /^\/otp\/verify-otp$/, ({ state, body }) => {
    if (body.otp !== OTP) bad(`Invalid OTP. The demo code is ${OTP}.`);
    const match = [...state.pending].reverse().find((p) =>
      body.type === 'email' ? p.email === body.destination : phoneKey(p.phone) === phoneKey(body.destination));
    if (!match) bad('Start the registration again');
    return { user_id: match.user_id, status_message: 'verified' };
  }],
  ['POST', /^\/user\/register$/, ({ state, body }) => {
    const pending = state.pending.find((p) => p.user_id === body.user_id) ?? bad('Start the registration again');
    state.pending = state.pending.filter((p) => p !== pending);
    state.users.push(newUser({ ...pending, password: body.password }));
    return { user_id: pending.user_id, status_message: 'Registration complete' };
  }],
  ['POST', /^\/otp\/password-reset-request$/, ({ state, body }) => {
    if (!state.users.some((u) => phoneKey(u.phone) === phoneKey(body.phone))) bad('No account uses this phone number');
    return { status_message: 'OTP sent' };
  }],
  ['POST', /^\/otp\/password-reset$/, ({ state, body }) => {
    if (body.otp !== OTP) bad(`Invalid OTP. The demo code is ${OTP}.`);
    const user = state.users.find((u) => phoneKey(u.phone) === phoneKey(body.phone)) ?? bad('No account uses this phone number');
    user.password = body.password;
    return { status_message: 'Password updated' };
  }],
  ['GET', /^\/user\/my-profile$/, ({ state }) => {
    const user = state.users.find((u) => u.user_id === state.session);
    if (!user) bad(state.session ? 'user_not_found' : 'Please log in', state.session ? 400 : 401);
    return profile(user);
  }],
  ['PUT', /^\/user\/my-profile$/, ({ user, body }) => {
    Object.assign(user, {
      verification_type: body.verification_type, verification_id: body.verification_id,
      address: body.address, dob: body.dob, isProfileCompleted: 'true',
    });
    return { ...profile(user), status_message: 'Profile updated' };
  }, true],
  ['DELETE', /^\/user\/delete-my-profile$/, ({ state, user }) => {
    state.users = state.users.filter((u) => u !== user);
    state.session = null;
    return { status_message: 'Account deleted' };
  }, true],
  ['POST', /^\/user\/register-sso$/, ({ state, body }) => {
    if (!state.session) bad('Please log in', 401);
    const a = body?.attributes ?? {};
    state.users.push(newUser({
      user_id: state.session, name: a.name, email: a.email, phone: a.phone_number,
      one_id: 'ONEID-000123', sso_provider: 'oneid', password: null,
    }));
    return { status_message: 'Registered' };
  }],

  // Events and site content
  ['GET', /^\/event\/api\/v1\/events\/list$/, ({ state, query }) => {
    const programId = Number(query.get('programId'));
    const list = published()
      .map((e: any) => homeEvent(e, state))
      .filter((e: any) => (programId ? e.programId === programId : true) && new Date(e.eventEndDateTime).getTime() >= Date.now())
      .sort((a: any, b: any) => a.eventStartDateTime.localeCompare(b.eventStartDateTime));
    return list.slice(0, Number(query.get('numberOfEvents')) || list.length);
  }],
  ['GET', /^\/event\/api\/v1\/events\/programs$/, () => seed.programs],
  ['GET', /^\/event\/api\/v1\/events\/venue-details\/([^/]+)$/, ({ state, params }) =>
    venueDetails(eventById(params[0]) ?? bad('Event not found', 404), state)],
  ['GET', /^\/event\/api\/v1\/events\/([^/]+)$/, ({ state, params }) =>
    homeEvent(eventById(params[0]) ?? bad('Event not found', 404), state)],
  ['GET', /^\/event\/api\/v1\/ticket-pricing\/list$/, () =>
    seed.ticketPricing.filter((p: any) => p.isPublished).map((p: any) => ({
      ...p,
      ticketPricingId: p.id,
      attributes: p.attributes.map((a: any) => ({ ...a, ticketPricingProgramId: p.id })),
    }))],
  // The portal expects every program with published events, and picks one itself.
  ['GET', /^\/event\/api\/v1\/ticket-pricing\/program-pricing$/, () =>
    seed.programs.map((program: any) => ({
      programId: program.id,
      programName: program.name,
      programStartDate: program.startDateTime,
      events: published().filter((e: any) => e.programId === program.id).flatMap((e: any) =>
        Object.entries(e.prices).map(([levelId, price]) => {
          const level = seed.levels.find((l: any) => l.id === Number(levelId));
          const gallery = seed.galleries.find((g: any) => g.id === level.venueGalleryId);
          return { eventId: e.eventId, eventName: e.name, venueId: e.venueId, venueName: venueOf(e).name, galleryName: gallery.name, ticketType: level.name, price };
        })),
    })).filter((p: any) => p.events.length)],
  ['GET', /^\/(?:admin|event)\/api\/v1\/general-notice\/public$/, () => seed.generalNotices],
  ['GET', /^\/(?:admin|event)\/api\/v1\/landing-page-image\/public$/, landing],
  ['GET', /^\/(?:admin|event)\/api\/v1\/header-footer$/, () => seed.headerFooter],
  ['GET', /^\/(?:admin|event)\/api\/v1\/gallery$/, () =>
    ['Gallery_Page_Segment_1', 'Gallery_Page_Segment_2'].map((type) => ({
      title: images([type])[0]?.title ?? '',
      imageUrls: images([type]).map((i: any) => i.imageUrl),
    }))],

  // Seat selection and booking
  ['GET', /^\/admin\/api\/v1\/discount\/program\/\d+\/([^/]+)\/(\d+)$/, ({ params }) =>
    discountFor(eventById(params[0]) ?? bad('Event not found', 404), params[1]) ?? {}],
  ['POST', /^\/booking\/api\/v1\/user-booking-order\/apply-promo-code$/, ({ state, user, body }) => {
    const result = checkPromo(body.promoCode, eventById(body.eventId), body.galleryId, user.user_id, state);
    return result.error ? bad(result.error) : result;
  }, true],
  ['GET', /^\/booking\/api\/v1\/capacity\/level-user-portal-seats$/, ({ state, query }) => {
    const stock = seatsOf(eventById(query.get('eventId')), query.get('levelId'), state);
    return { total: stock.total.join(','), available: stock.available.join(',') };
  }, true],
  ['POST', /^\/booking\/api\/v1\/user-booking-order$/, ({ state, user, body }) => {
    try {
      const order = createOrder(state, user.user_id, body);
      order.oneIdUserId = user.one_id; // as the backend does when the order is placed
      return { checkoutUrl: `/sandbox-gateway.html?order=${order.publicId}` };
    } catch (error: any) {
      return bad(error.message);
    }
  }, true],
  ['GET', /^\/booking\/api\/v1\/user-booking-order\/list$/, ({ state, user, query }) => {
    const rows = state.orders
      .filter((o) => o.userId === user.user_id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (query.get('sortOrder') !== 'Ascending') rows.reverse();
    const size = Number(query.get('pageSize')) || 10;
    const from = (Math.max(1, Number(query.get('page')) || 1) - 1) * size;
    return { items: rows.slice(from, from + size).map((o) => bookingRow(o, state)), totalCount: rows.length };
  }, true],
  ['GET', /^\/booking\/api\/v1\/user-booking-order\/check-generated-status$/, (ctx) =>
    myOrder(ctx, ctx.query.get('id')!).status === 'Generated', true],
  ['GET', /^\/booking\/api\/v1\/user-booking-order\/([^/]+)$/, (ctx) => bookedTickets(myOrder(ctx, ctx.params[0]), ctx.state), true],

  // Ticketing
  ['GET', /^\/ticketing\/api\/v1\/booking-order-ticket\/details$/, (ctx) =>
    bookedTickets(myOrder(ctx, ctx.query.get('publicId')!), ctx.state), true],
  ['PATCH', /^\/ticketing\/api\/v1\/booking-order-ticket$/, ({ state, user, body }) => {
    const ticket = state.orders.filter((o) => o.userId === user.user_id).flatMap((o) => o.tickets).find((t: any) => t.id === body.id)
      ?? bad('Ticket not found', 404);
    ticket.ticketHolderName = body.ticketHolderName;
    ticket.ticketHolderIdentification = body.ticketHolderIdentification;
    return body;
  }, true],
  ['PATCH', /^\/ticketing\/api\/v1\/booking-order-ticket\/generate-request\/([^/]+)$/, (ctx) => {
    const order = myOrder(ctx, ctx.params[0]);
    if (order.status !== 'Paid') bad('Tickets can only be requested for a paid order');
    order.status = 'Requested';
    order.requestedAt = iso();
    return bookedTickets(order, ctx.state);
  }, true],
  ['GET', /^\/ticketing\/api\/v1\/booking-order-ticket\/download$/, (ctx) => {
    const { order, ticket } = myTicket(ctx, ctx.query.get('ticketNumber')!);
    return { file: { kind: 'ticket', data: { booking: bookedTickets(order, ctx.state), ticketNumber: ticket.ticketNumber } } };
  }, true],
  ['GET', /^\/ticketing\/api\/v1\/booking-order-ticket\/download-all\/([^/]+)$/, (ctx) =>
    ({ file: { kind: 'tickets', data: { booking: bookedTickets(myOrder(ctx, ctx.params[0]), ctx.state) } } }), true],
  ['GET', /^\/ticketing\/api\/v1\/booking-order-ticket\/download-invoice\/([^/]+)$/, (ctx) =>
    ({ file: { kind: 'invoice', data: { booking: bookedTickets(myOrder(ctx, ctx.params[0]), ctx.state), user: ctx.user } } }), true],
  ['GET', /^\/ticketing\/api\/v1\/booking-order-ticket\/share$/, (ctx) =>
    `https://tickets.gobcb.example.com/t/${myTicket(ctx, ctx.query.get('ticketNumber')!).ticket.ticketNumber}`, true],
  ['POST', /^\/ticketing\/api\/v1\/booking-order-ticket\/sync-order-to-oneid\/([^/]+)$/, (ctx) => {
    Object.assign(myOrder(ctx, ctx.params[0]), { oneIdUserId: ctx.user.one_id, oneIdSynced: true });
    return { status_message: 'Order synced to OneID' };
  }, true],

  // Support issues and chat
  ['POST', /^\/userissue\/api\/v1\/user-issue$/, (ctx) => {
    const order = myOrder(ctx, ctx.body.publicOrderId);
    const id = nextId(ctx.state);
    const issue = {
      id, issueNumber: `ISS-${String(id).padStart(5, '0')}`, orderNumber: order.orderNumber, orderDate: order.createdAt,
      publicOrderId: order.publicId, description: ctx.body.description, feedback: null as any, status: 'Pending',
      createdAt: iso(), createdBy: ctx.user.user_id, updatedAt: null as any, updatedBy: null as any, resolvedAt: null as any, resolvedBy: null as any,
      isDeleted: false, isActive: true,
    };
    ctx.state.issues.push(issue);
    return issue;
  }, true],
  ['GET', /^\/userissue\/api\/v1\/user-issue\/user\/[^/]+$/, ({ state, user }) =>
    state.issues.filter((i) => i.createdBy === user.user_id).reverse(), true],
  ['GET', /^\/userissue\/api\/v1\/user-issue\/user-detail\/([^/]+)$/, ({ state, user, params }) =>
    issueDetail(state.issues.find((i) => i.publicOrderId === params[0] && i.createdBy === user.user_id) ?? bad('User issue not found'), state), true],
  ['GET', /^\/userissue\/api\/v1\/user-issue-chat\/(\d+)\/messages$/, ({ state, params }) => {
    const items = state.messages.filter((m) => m.userIssueId === Number(params[0]));
    return { totalCount: items.length, items, message: 'success' };
  }, true],
  ['POST', /^\/userissue\/api\/v1\/user-issue-chat\/send$/, ({ state, body }) => {
    const message = addMessage(state, {
      userIssueId: Number(body.UserIssueId), senderType: body.SenderType, senderId: body.SenderId,
      senderName: body.SenderName, message: body.Message, ...body.attachment,
    });
    return { success: true, message: 'sent', data: message };
  }, true],
  ['GET', /^\/userissue\/api\/v1\/user-issue-chat\/message\/(\d+)\/attachment\/download$/, ({ state, params }) =>
    ({ file: { kind: 'attachment', data: state.messages.find((m) => m.id === Number(params[0])) ?? bad('Attachment not found', 404) } }), true],
];

/** Answers one call. Every route that is not in the table fails closed with 501. */
export function handle(method: string, path: string, query: URLSearchParams, body: any = null): Reply {
  const state = load();
  settle(state);
  for (const [verb, pattern, handler, needsUser] of ROUTES) {
    const match = verb === method && pattern.exec(path);
    if (!match) continue;
    try {
      const user = state.users.find((u) => u.user_id === state.session);
      if (needsUser && !user) bad('Please log in', 401);
      const result = handler({ state, user, body, query, params: match.slice(1) });
      if (method !== 'GET') save(state);
      return result?.file ? { status: 200, file: result.file } : { status: 200, body: result };
    } catch (error) {
      if (error instanceof Fail) return { status: error.status, body: error.error };
      throw error;
    }
  }
  return { status: 501, body: { title: `The sandbox has no route for ${method} ${path}` } };
}
