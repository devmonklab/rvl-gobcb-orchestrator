export interface IEventDetails {
  id: number;
  programId: number;
  eventId: string;
  venueId: number;
  name?: string;
  startDateTime: string;
  endDateTime: string;
  eventCoverImage: string;
  minimumPrice: number;
  isPublished: boolean;
  isVatInclusive: boolean;
  venue: Venue;
  segments: Segment[];
}

export interface Venue {
  id: number;
  name: string;
  location: string;
  svgMapImage: any;
  venueGalleries: any;
}

export interface Segment {
  segmentId: string;
  id: number;
  name: string;
  segmentType: string;
  startDateTime: string;
  endDateTime: string;
  team1Id: number;
  team1: Team1;
  team2Id: number;
  team2: Team2;
  bannerImage: string;
}

export interface Team1 {
  id: number;
  name: string;
  shortName: string;
  logo: string;
}

export interface Team2 {
  id: number;
  name: string;
  shortName: string;
  logo: string;
}
