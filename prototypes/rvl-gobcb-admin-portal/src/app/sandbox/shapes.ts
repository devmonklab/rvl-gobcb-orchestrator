// GOBCB sandbox — the row shapes shared between endpoint groups.
// SANDBOX-ONLY file. Handlers store and return untyped `Row`s; the interfaces below are
// the agreement between groups about the fields each shared table guarantees.
// A group may add fields, but must keep the ones listed here and their meaning.
//
// Dates are ISO strings without a zone ("2027-01-22T12:00:00"), read as local time.
// "Now" is the real clock: seeded events use fixed anchor dates, plus date arithmetic
// from the reset time where a live/past state must hold whenever the demo is run.

import { ChargeSettings } from './rules/pricing';

// ---- Program and events (written by the program/event group) ------------------

export interface TeamRef {
  id: number;
  name: string;
  shortName: string;
  logo: string;
}

export interface EventSegment {
  id: number;
  /** GUID string. */
  segmentId: string;
  name: string;
  /** "Sport" | "Concert". */
  segmentType: string;
  startDateTime: string;
  endDateTime: string;
  team1Id: number | null;
  team1: TeamRef | null;
  team2Id: number | null;
  team2: TeamRef | null;
  bannerImage: string;
}

/** Table `events` — one row per match/show. */
export interface EventRow {
  /** Numeric id used by /events/{id}. */
  id: number;
  /** GUID string used by event-settings, eventsVenueDetails and the ticketing service. */
  eventId: string;
  programId: number;
  venueId: number;
  name: string;
  startDateTime: string;
  endDateTime: string;
  eventCoverImage: string;
  minimumPrice: number;
  isPublished: boolean;
  isActive: boolean;
  isVatInclusive: boolean;
  createdAt: string;
  updatedAt: string;
  segments: EventSegment[];
}

/** Table `eventSettings` — keyed by the event's GUID `eventId`. */
export interface EventSettingsRow extends ChargeSettings {
  id: number;
  eventId: string;
  programId: number;
  paymentGateway: number;
  limitedAvailabilityThreshold: number;
  allowableMaximumOrderPerUser: number;
  allowableMaximumSeatPerOrder: number;
  ticketSellingStartFromHour: number;
  ticketSellingStopFromHour: number;
  ticketAvailableFromHour: number;
  ticketNumberPrefix: string;
}

/**
 * Table `eventVenueDetails` — one row per (event, level) with the price and capacity
 * configured on the event's Gallery Pricing & Capacity page.
 */
export interface EventVenueDetailRow {
  id: number;
  /** The event's GUID string. */
  eventId: string;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  /** `levelId` everywhere in the UI and the ticketing API. */
  blockLevelId: number;
  pricePerSeat: number;
  /** Seats the event may sell for this level. */
  seatingCapacity: number;
  /** Denormalised names, so reports and tickets need no lookups. */
  galleryName: string;
  blockName: string;
  levelName: string;
}

/**
 * Table `seatReservations` — complimentary/partner holds created from Allocate/Deallocate.
 * `publicId` is the `reservationId` the ticketing endpoints receive.
 */
export interface SeatReservationRow {
  id: number;
  publicId: string;
  eventId: string;
  blockLevelId: number;
  programId: number;
  /** "Complimentary" | "Partner". */
  type: string;
  reservationCategory: string;
  numberOfSeats: number;
  /** "Reserved" | "Released". */
  action: string;
  /** Seats still free for ticket generation; shrinks as tickets are reserved. */
  availableSeats: string[];
  createdAt: string;
  createdBy: string;
}

// ---- Bookings and tickets (written by the tickets/reports group) --------------

export type BookingStatus = 'Pending' | 'Failed' | 'Paid' | 'Cancelled' | 'Requested' | 'Generated';

/** Table `userBookingOrders` — one customer purchase. */
export interface BookingOrderRow {
  id: number;
  orderNumber: string;
  /** The event's GUID string. */
  eventId: string;
  programId: number;
  venueId: number;
  blockLevelId: number;
  userId: string;
  customerName: string;
  customerPhone: string;
  quantity: number;
  unitPrice: number;
  grossAmount: number;
  discountAmount: number;
  vatAmount: number;
  serviceChargeAmount: number;
  payableAmount: number;
  status: BookingStatus;
  /** 1 = DgePay, 2 = SSLCommerz. */
  paymentGateway: number;
  transactionId: string;
  /** What the gateway actually settled; differs from payableAmount on a discrepancy. */
  paidAmount: number;
  createdAt: string;
}

export type TicketStatus = 'Active' | 'Requested' | 'Generated';

/** Table `tickets` — one seat. `levelId` joins it to eventVenueDetails. */
export interface TicketRow {
  id: number;
  ticketNumber: string;
  orderId: number;
  eventId: string;
  programId: number;
  levelId: number;
  galleryName: string;
  blockName: string;
  levelName: string;
  price: number;
  status: TicketStatus;
  /** Set for tickets created from a complimentary/partner reservation. */
  reservationId: string | null;
  seatNo: string;
  isUsed: boolean;
  checkedAt: string | null;
  /** Sub of the checker that scanned it. */
  checkedBy: string | null;
  gateId: number | null;
  gateName: string;
  createdAt: string;
}

// ---- People and support (written by the support/users/site group) ------------

/** Table `ticketCheckers` — a checker account; `userId` is the Cognito sub. */
export interface TicketCheckerRow {
  id: number;
  userId: string;
  name: string;
  phone: string;
  email: string;
  /** Enabled = can sign in to the checker app. */
  isActive: boolean;
  createdAt: string;
}

/**
 * Table `ticketCheckerGates` (program/event group) — which checkers scan which gate
 * for an event: `{ id, eventId (GUID), gateId (venue entry gate id), gateName, checkerIds: string[] }`.
 */

/** Table `userIssues` — a customer complaint on a booking order. */
export interface UserIssueRow {
  id: number;
  programId: number;
  orderId: number;
  orderNumber: string;
  userId: string;
  customerName: string;
  phone: string;
  subject: string;
  description: string;
  category: string;
  /** "Open" | "Resolved". */
  status: string;
  createdAt: string;
  updatedAt: string;
}

/** Table `userIssueMessages` — the conversation on an issue. */
export interface UserIssueMessageRow {
  id: number;
  issueId: number;
  /** "Customer" | "Support". */
  senderRole: string;
  senderName: string;
  message: string;
  attachmentName: string;
  isRead: boolean;
  createdAt: string;
}
