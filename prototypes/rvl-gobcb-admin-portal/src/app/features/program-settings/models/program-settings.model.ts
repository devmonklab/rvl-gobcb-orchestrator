export interface IProgramSettings {
  id: number;
  programId: number;
  allowableMaximumOrderPerUser: number;
  allowableMaximumSeatPerOrder: number;
  ticketSellingStartFromHour: number;
  ticketSellingStopFromHour: number;
  ticketAvailableFromHour: number;
  limitedAvailabilityThreshold: number;
  ticketNumberPrefix: string;
  vat: number;
  isVatPercentage: boolean;
  serviceCharge: number;
  isServiceChargePercentage: boolean;
}

export enum LandingPageType {
  Banner = 'Banner',
  Sponsor = 'Sponsor',
  Graffiti = 'Graffiti',
  Advertisement = 'Advertisement',
}
