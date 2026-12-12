export interface ProgramSettings {
  id: number;
  programId: number;
  paymentGateway: number;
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
  isVatInclusive: boolean | null;
}
