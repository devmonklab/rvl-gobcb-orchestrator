import { EventDetails } from "@modules/featured/events/models/home-event"

export interface BookedTickets {
  tickets: Ticket[]
  eventDetails: EventDetails
  venueDetails: BookedSeatDetails
  ticketAttributes?: TicketAttributesResponse
  publicId: string
  programId: number
  eventId: string
  galleryId: number
  blockId: number
  levelId: number
  userId: string
  orderNumber: string
  numberOfSeats: number
  pricePerSeat: number
  promoCode: string
  promoDiscount: number
  totalCharge: number
  vat: number
  platformCharge: number
  discount: number
  status: string
  paymentInfo: string
  createdAt: string
  eventStartDateTime: string
  eventEndDateTime: string
  paymentMethod: string
  transactionId: string
  isVatInclusive: boolean
  vatIncludedBasePricePerSeat: number
  hasSeats: boolean
  seats?: string
}

export interface Ticket {
  bookingOrderId: number
  bookingOrderPublicId: string
  galleryId: number
  blockId: number
  levelId: number
  ticketNumber: string
  status: string
  createdAt: string
  id: number
  ticketHolderName?: string
  ticketHolderIdentification?: string
  blankTicketUrl?: string
  signedTicketUrl?: string
  seat?: string
}

export interface TicketHolderInfo {
  id: number
  ticketHolderName: string
  ticketHolderIdentification: string
}

export interface BookedSeatDetails {
  venueName: string
  gallery: string
  block: string
  level: string
  entryGate: string
  miniGate: string
}

export interface TicketAttributesResponse {
  programId: number
  venueType: string
  dynamicAttributes: DynamicAttribute[]
  showVenueName: boolean
  showSegmentDateTime: boolean
}

export interface DynamicAttribute {
  name: string
  value: string
  isVisible: boolean
  priority: number
}