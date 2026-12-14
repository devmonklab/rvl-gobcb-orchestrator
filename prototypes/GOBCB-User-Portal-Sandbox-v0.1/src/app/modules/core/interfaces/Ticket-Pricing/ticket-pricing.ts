export interface TicketAttribute {
  id: number;
  ticketPricingProgramId: number;
  attributeName: string;
  attributePrice: number;
}

export interface TicketPricingProgram {
  id: number;
  ticketPricingId: number;
  programName: string;
  venueName: string;
  isPublished: boolean;
  attributes: TicketAttribute[];
}

export interface EventPricing {
  eventId: number;
  eventName: string;
  venueId: number;
  venueName: string;
  galleryName: string;
  ticketType: string;
  price: number;
}

export interface ProgramPricing {
  programId: number;
  programName: string;
  programStartDate: string;
  events: EventPricing[];
}
