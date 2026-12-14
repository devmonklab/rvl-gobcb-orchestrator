export interface Booking {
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
  totalCharge: number
  vat: number
  platformCharge: number
  discount: number
  status: string
  paymentInfo: string
  createdAt: string
  eventName: string
  eventStartDateTime: string
  eventEndDateTime: string
  oneIdSync: boolean
  oneIdUserId?: string
}

export interface BookingTable {
  id: string;
  eventName: string;
  eventDate: string;
  bookingId: string;
  bookingDate: string;
  status: string;
  quantity: number;
  eventEndDate: string;
  oneIdSync: boolean;
  oneIdUserId?: string;
}


