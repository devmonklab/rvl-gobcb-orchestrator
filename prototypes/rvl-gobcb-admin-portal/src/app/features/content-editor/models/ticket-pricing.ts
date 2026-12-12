export interface TicketPricing {
  id: number;
  ticketPricingId: number;
  programName: string;
  venueName: string;
  isPublished: boolean;
  attributes: Attribute[];
}

export interface Attribute {
  id: number;
  ticketPricingId: number;
  attributeName: string;
  attributePrice: number;
}


export interface FlattenedTicketPricing {
  pricingId: number;
  programId: number;
  programName: string;
  venueId: number;
  venueName: string;
  orderNumber: number;
}