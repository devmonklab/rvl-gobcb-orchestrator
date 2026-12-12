export interface IVenueDetails {
  id: number;
  name?: string;
  location: string;
  shortName: string;
  type: string;
  svgMapImage: string;
  isAssigned: boolean;
  updatedAt?: string;
}
