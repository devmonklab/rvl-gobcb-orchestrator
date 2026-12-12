export interface Program {
  id: number;
  name: string;
  shortName: string;
  logo: string;
  startDateTime: string;
  endDateTime: string;
  programVenues: ProgramVenue[];
  programSettings: ProgramSetting[];
}

export interface ProgramVenue {
  id: number;
  programId: number;
  venueId: number;
  svgMapImage: string | null;
  venue: Venue;
}

export interface Venue {
  id: number;
  type: string;
  shortName: string;
  name: string;
  location: string;
  svgMapImage: string;
  totalCapacity: number;
  venueGalleries: any;
}

export interface ProgramSetting {
  id: number;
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
