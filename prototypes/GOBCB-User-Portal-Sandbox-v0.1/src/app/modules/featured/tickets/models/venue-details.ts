export interface VenueDetails {
  id: number
  eventId: string
  eventName: string
  eventStartDateTime: string
  eventEndDateTime: string
  ticketSellingStartDateTime: string
  ticketSellingStopDateTime: string
  ticketAvailabilityStartDateTime: string
  minimumPrice: number
  availabilityStatus: string
  segments: Segment[]
  venue: Venue
  vat: number
  isVatPercentage: boolean
  serviceCharge: number
  isServiceChargePercentage: boolean
  isVatInclusive: boolean
  allowableMaximumSeatPerOrder: number
  allowableMaximumOrderLimit?: number
  eventSettings?: EventSettings
}

export interface Segment {
  id: number
  name: string
  segmentType: string
  startDateTime: string
  endDateTime: string
}

export interface Venue {
  name: string;
  location: string;
  svgFile: string;
  venueGalleries: VenueGallery[];
}

export interface VenueGallery {
  id: number;
  name: string;
  svgKey: string;
  isSeatMapped: boolean;
  galleryBlocks: GalleryBlock[];
}

export interface GalleryBlock {
  id: number;
  name: string;
  svgKey: string;
  isSeatMapped: boolean;
  blockLevels: BlockLevel[];
}

export interface BlockLevel {
  id: number;
  name: string;
  svgKey: string;
  isSeatMapped: boolean;
  pricePerSeat: number;
  availableCapacity: number;
  discount?: number;
  vat?: number;
  serviceCharge?: number;
  hasSeats: boolean;
}

export interface EventSettings {
  id: number;
  eventId: number;
  programId: number;
  limitedAvailabilityThreshold: number;
  allowableMaximumOrderPerUser: number;
  allowableMaximumSeatPerOrder: number;
  ticketSellingStartFromHour: number;
  ticketSellingStopFromHour: number;
  ticketAvailableFromHour: number;
  ticketNumberPrefix: string;
  vat: number;
  isVatPercentage: boolean;
  serviceCharge: number;
  isServiceChargePercentage: boolean;
  isVatInclusive: boolean;
}