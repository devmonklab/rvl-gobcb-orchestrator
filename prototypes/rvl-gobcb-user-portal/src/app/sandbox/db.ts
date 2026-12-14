// SANDBOX-ONLY. Stands in for the backend databases: seed.json (exported from the admin prototype)
// is the catalogue, and everything the visitor does is kept in localStorage.
import seedJson from './seed.json';

export const seed: any = seedJson;
export const STORE_KEY = 'gobcb-portal-sandbox';
export const OTP = '123456';
export const DEMO_USER = { phone: '1700000011', password: 'Demo@1234' };

export interface State {
  createdAt: string;
  session: string | null;
  users: any[];
  pending: any[];
  orders: any[];
  issues: any[];
  messages: any[];
  /** Per numeric event id: forced availability status from the demo panel. */
  availability: Record<string, string>;
  requestAnytime: boolean;
  seq: { order: Record<string, number>; ticket: Record<string, number>; id: number };
}

export const pad = (value: number, width: number): string => String(value).padStart(width, '0');
export const round2 = (value: number): number => Math.round((value + Number.EPSILON) * 100) / 100;
/** Local time without a zone, the shape the backend sends. */
export const iso = (time: number = Date.now()): string => {
  const d = new Date(time);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}T${pad(d.getHours(), 2)}:${pad(d.getMinutes(), 2)}:${pad(d.getSeconds(), 2)}`;
};
export const HOUR = 3600_000;

let cache: { raw: string; state: State } | null = null;

export function load(): State {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw && cache?.raw === raw) return cache.state;
  if (raw) {
    cache = { raw, state: JSON.parse(raw) };
    return cache.state;
  }
  const state = freshState();
  save(state);
  return state;
}

export function save(state: State): void {
  const raw = JSON.stringify(state);
  localStorage.setItem(STORE_KEY, raw);
  cache = { raw, state };
}

export function reset(): void {
  localStorage.removeItem(STORE_KEY);
  cache = null;
}

export const nextId = (state: State): number => ++state.seq.id;

// ── Catalogue ────────────────────────────────────────────────────────────────

export const eventById = (id: unknown): any => seed.events.find((e: any) => String(e.id) === String(id) || e.eventId === id);
export const settingsOf = (event: any): any => seed.settings[event.programId];
export const venueOf = (event: any): any => seed.venues.find((v: any) => v.id === event.venueId);
export const levelById = (id: unknown): any => seed.levels.find((l: any) => String(l.id) === String(id));

export function timesOf(event: any, state: State = load()): { start: string; end: string } {
  if (!event.startsInHours) return { start: event.startDateTime, end: event.endDateTime };
  const start = new Date(state.createdAt).getTime() + event.startsInHours * HOUR;
  return { start: iso(start), end: iso(start + 8 * HOUR) };
}

const liveOrders = (state: State, event: any, levelId: unknown): any[] =>
  state.orders.filter((o) => o.eventNumericId === event.id && String(o.levelId) === String(levelId) && o.status !== 'Cancelled');

/** All seat labels of a level, the ones still free, and how many tickets remain. */
export function seatsOf(event: any, levelId: unknown, state: State = load()): { total: string[]; available: string[]; remaining: number } {
  const level = levelById(levelId);
  const total: string[] = level.hasSeats ? String(level.seats).split(',').map((s) => s.trim()).filter(Boolean) : [];
  const sold = seed.taken[`${event.eventId}|${level.id}`] ?? { count: 0, seats: [] };
  const orders = liveOrders(state, event, level.id);
  const used = new Set<string>([...sold.seats, ...orders.flatMap((o) => o.seats)]);
  const available = total.filter((seat) => !used.has(seat));
  const remaining = level.hasSeats
    ? available.length
    : Math.max(0, level.seatingCapacity - sold.count - orders.reduce((sum, o) => sum + o.numberOfSeats, 0));
  return { total, available, remaining };
}

export function availabilityOf(event: any, state: State = load()): string {
  const forced = state.availability[event.id];
  if (forced) return forced;
  if (new Date(timesOf(event, state).end).getTime() < Date.now()) return 'BookingClosed';
  // shortcut: the 10-day selling window is ignored so every upcoming match can be bought in the demo.
  return Object.keys(event.prices).some((levelId) => seatsOf(event, levelId, state).remaining > 0) ? 'Available' : 'SoldOut';
}

export function ticketsAvailableFrom(event: any, state: State = load()): string {
  if (state.requestAnytime) return iso(Date.now() - HOUR);
  return iso(new Date(timesOf(event, state).start).getTime() - settingsOf(event).ticketAvailableFromHour * HOUR);
}

// ── Money ────────────────────────────────────────────────────────────────────

const inWindow = (row: any): boolean =>
  row.isActive !== false && new Date(row.startDateTime).getTime() <= Date.now() && new Date(row.endDateTime).getTime() >= Date.now();

const covers = (row: any, event: any, galleryId: unknown): boolean =>
  row.programId === event.programId &&
  (!row.eventIds?.length || row.eventIds.includes(event.id)) &&
  (!row.galleryIds?.length || row.galleryIds.map(String).includes(String(galleryId)));

const typeName = (discountType: number): string => (discountType === 1 ? 'Percentage' : 'FixedAmount');

/** The running program discount for a gallery, or null. */
export function discountFor(event: any, galleryId: unknown): any {
  const row = seed.discounts.find((d: any) => inWindow(d) && covers(d, event, galleryId));
  return row ? { discountValue: row.discountValue, discountType: typeName(row.discountType) } : null;
}

export function checkPromo(code: string, event: any, galleryId: unknown, userId: string | null, state: State = load()): any {
  const promo = seed.promoCodes.find((p: any) => p.code.toLowerCase() === String(code).trim().toLowerCase());
  if (!promo || !covers(promo, event, galleryId)) return { error: 'Promo code is not valid for this selection' };
  if (new Date(promo.endDateTime).getTime() < Date.now()) return { error: 'Promo code has expired' };
  const paid = state.orders.filter((o) => o.promoCode === promo.code && o.status !== 'Cancelled');
  if (!inWindow(promo) || promo.usedCount + paid.length >= promo.totalUsageLimit) return { error: 'Promo code is not active' };
  if (paid.filter((o) => o.userId === userId).length >= promo.limitPerUser) return { error: 'Promo code is not active: your usage limit is reached' };
  return {
    isSuccess: true,
    code: promo.code,
    discountValue: promo.discountValue,
    discountType: typeName(promo.discountType),
    discountAppliedTo: promo.discountAppliedTo === 2 ? 'DiscountedPrice' : 'BasePrice',
  };
}

/** Same arithmetic as the seat page, so the gateway charges exactly what the buyer saw. */
export function price(event: any, unitPrice: number, quantity: number, discount: any, promo: any) {
  const s = settingsOf(event);
  const off = (rule: any, base: number): number =>
    !rule ? 0 : rule.discountType === 'Percentage' ? (base * rule.discountValue) / 100 : rule.discountValue * quantity;
  const subtotal = unitPrice * quantity;
  const systemDiscount = off(discount, subtotal);
  const promoDiscount = off(promo, promo?.discountAppliedTo === 'DiscountedPrice' ? subtotal - systemDiscount : subtotal);
  const net = subtotal - systemDiscount - promoDiscount;
  const serviceCharge = round2(s.isServiceChargePercentage ? (net * s.serviceCharge) / 100 : s.serviceCharge * quantity);
  const vat = s.isVatPercentage ? ((net + serviceCharge) * s.vat) / 100 : s.vat * quantity;
  return {
    discount: round2(systemDiscount),
    promoDiscount: round2(promoDiscount),
    platformCharge: serviceCharge,
    vat: round2(vat),
    totalCharge: round2(net + serviceCharge + vat),
  };
}

// ── Orders ───────────────────────────────────────────────────────────────────

/** Adds an order and its tickets; throws the message to show the buyer. */
export function createOrder(state: State, userId: string, body: any, status = 'Pending'): any {
  const event = eventById(body.eventId);
  const user = state.users.find((u) => u.user_id === userId);
  const level = levelById(body.levelId);
  if (!event || !level || !event.prices[level.id]) throw new Error('This ticket is not on sale');
  if (availabilityOf(event, state) === 'SoldOut' || availabilityOf(event, state) === 'BookingClosed') throw new Error('Booking is closed for this match');
  const settings = settingsOf(event);
  const quantity = Number(body.numberOfSeats);
  if (!(quantity >= 1 && quantity <= settings.allowableMaximumSeatPerOrder)) throw new Error(`You can buy up to ${settings.allowableMaximumSeatPerOrder} tickets per order`);
  const mine = state.orders.filter((o) => o.userId === userId && o.eventNumericId === event.id && o.status !== 'Cancelled');
  if (mine.length >= settings.allowableMaximumOrderPerUser) throw new Error(`You already have ${mine.length} orders for this match`);

  const stock = seatsOf(event, level.id, state);
  if (stock.remaining < quantity) throw new Error('Not enough tickets left at this level');
  let seats: string[] = [];
  if (level.hasSeats) {
    seats = String(body.seats ?? '').split(',').filter(Boolean);
    if (!seats.length) seats = stock.available.slice(0, quantity);
    if (seats.length !== quantity || seats.some((seat) => !stock.available.includes(seat))) throw new Error('Those seats have just been taken. Pick again.');
  }

  const galleryId = level.venueGalleryId;
  let promo: any = null;
  if (body.promoCode) {
    promo = checkPromo(body.promoCode, event, galleryId, userId, state);
    if (promo.error) throw new Error(promo.error);
  }
  const unitPrice = event.prices[level.id];
  const amounts = price(event, unitPrice, quantity, discountFor(event, galleryId), promo);
  const program = seed.programs.find((p: any) => p.id === event.programId);
  state.seq.order[event.programId] = (state.seq.order[event.programId] ?? 0) + 1;
  const holders = body.bookedUserDetails ?? [];
  const id = nextId(state);
  const order = {
    id,
    publicId: crypto.randomUUID(),
    orderNumber: `${program.shortName}-${new Date(timesOf(event, state).start).getFullYear()}-${pad(state.seq.order[event.programId], 5)}`,
    userId,
    eventNumericId: event.id,
    programId: event.programId,
    galleryId,
    blockId: level.galleryBlockId,
    levelId: level.id,
    numberOfSeats: quantity,
    pricePerSeat: unitPrice,
    seats,
    promoCode: promo?.code ?? '',
    ...amounts,
    status,
    paymentInfo: '',
    createdAt: iso(),
    requestedAt: null as any,
    tickets: Array.from({ length: quantity }, (_, i) => {
      state.seq.ticket[event.id] = (state.seq.ticket[event.id] ?? 0) + 1;
      return {
        id: nextId(state),
        ticketNumber: `${settings.ticketNumberPrefix}${pad(event.id, 2)}-${pad(state.seq.ticket[event.id], 6)}`,
        ticketHolderName: holders[i]?.userName || (i === 0 ? user?.name ?? '' : ''),
        ticketHolderIdentification: holders[i]?.phoneNumber || (i === 0 ? user?.phone ?? '' : ''),
        seat: seats[i] ?? '',
      };
    }),
  };
  state.orders.push(order);
  return order;
}

export function markPaid(order: any, method = 'bKash'): void {
  order.status = 'Paid';
  order.paymentInfo = JSON.stringify({ data: { payment_method: method, txn_id: `SBX${Date.now().toString(36).toUpperCase()}`, amount: order.totalCharge } });
}

/** Stands in for the ticket worker: the portal has no request button, so a paid order queues itself. */
export function settle(state: State): void {
  let changed = false;
  for (const order of state.orders) {
    // paidAt is set by the gateway only, so the seeded "Paid" history order stays Paid.
    if (order.status === 'Paid' && order.paidAt && new Date(ticketsAvailableFrom(eventById(order.eventNumericId), state)).getTime() <= Date.now()) {
      order.status = 'Requested';
      order.requestedAt = iso();
      changed = true;
    }
    if (order.status === 'Requested' && Date.now() - new Date(order.requestedAt).getTime() >= 8000) {
      order.status = 'Generated';
      // The backend pushes a OneID user's tickets to OneID as it generates them.
      order.oneIdSynced = !!order.oneIdUserId;
      changed = true;
    }
  }
  if (changed) save(state);
}

// ── First visit ──────────────────────────────────────────────────────────────

function freshState(): State {
  const now = Date.now();
  const demo = {
    user_id: 'sandbox-user-demo',
    name: 'Tanvir Ahmed',
    phone: `+880${DEMO_USER.phone}`,
    email: 'tanvir.ahmed@example.com',
    password: DEMO_USER.password,
    address: 'House 12, Road 5, Dhanmondi, Dhaka',
    dob: '1994-03-18',
    verification_type: 'NID',
    verification_id: '1994123456789',
    isProfileCompleted: 'true',
    registration_datetime: iso(now - 90 * 24 * HOUR),
  };
  const state: State = {
    createdAt: iso(now),
    session: null,
    users: [demo],
    pending: [],
    orders: [],
    issues: [],
    messages: [],
    availability: {},
    requestAnytime: true,
    seq: { order: { ...seed.seq.order }, ticket: { ...seed.seq.ticket }, id: 1000 },
  };
  // Some history: a finished Test, a paid match waiting to be requested, and tickets ready to download.
  const history = (eventId: number, quantity: number, status: string, daysAgo: number): void => {
    const event = eventById(eventId);
    const levelId = Object.keys(event.prices).find((id) => seatsOf(event, id, state).remaining >= quantity);
    if (!levelId) return;
    const order = createOrderFromHistory(state, event, levelId, quantity);
    markPaid(order);
    order.status = status;
    order.createdAt = iso(now - daysAgo * 24 * HOUR);
  };
  history(5, 2, 'Generated', 55);
  history(3, 2, 'Paid', 2);
  history(1, 1, 'Generated', 1);
  return state;
}

/** Like createOrder, but for matches that may already be over. */
function createOrderFromHistory(state: State, event: any, levelId: string, numberOfSeats: number): any {
  const forced = state.availability[event.id];
  state.availability[event.id] = 'Available';
  try {
    return createOrder(state, 'sandbox-user-demo', { eventId: event.eventId, levelId, numberOfSeats });
  } finally {
    if (forced) state.availability[event.id] = forced;
    else delete state.availability[event.id];
  }
}
