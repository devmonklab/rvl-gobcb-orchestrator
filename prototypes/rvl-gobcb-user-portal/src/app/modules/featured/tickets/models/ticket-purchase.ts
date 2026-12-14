export interface TicketPurchase {
    eventId: string
    galleryId: number
    blockId: number
    levelId: number
    numberOfSeats: number
    pricePerSeat: number
    promoCode: string
    totalCharge: number
    vat: number
    hasSeats: boolean,
    seats?: string,
    bookedUserDetails: Array<{
      userName: string;
      phoneNumber: string;
  }>;
  }
  