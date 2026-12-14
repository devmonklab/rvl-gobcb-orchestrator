export interface UserBookingOrder {
  id: number; // Unique identifier for the booking
  publicId: string; // Public identifier for the booking
  programId: number; // Program identifier
  eventId: string; // Event identifier
  galleryId: number; // Gallery identifier
  blockId: number; // Block identifier
  levelId: number; // Level identifier
  userId: string; // User identifier
  orderNumber: string; // Order number
  numberOfSeats: number; // Number of seats booked
  pricePerSeat: number; // Price per seat
  promoCode: string; // Promotional code applied
  totalCharge: number; // Total charge for the booking
  vat: number; // Value-added tax amount
  platformCharge: number; // Platform service charge
  discount: number; // Discount applied
  status: string; // Booking status (e.g., Paid)
  paymentInfo: string; // Payment information (serialized JSON string)
  createdAt: string; // Booking creation timestamp
  eventName: string; // Event name
  eventStartDateTime: string; // Event start timestamp
  eventEndDateTime: string; // Event end timestamp
}
