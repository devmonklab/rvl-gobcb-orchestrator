export interface HomeEvent {
  id: number
  eventId: string
  eventName: string
  programId: number
  bannerImage: string
  eventStartDateTime: string
  eventEndDateTime: string
  ticketSellingStartDateTime: string
  ticketSellingStopDateTime: string
  minimumPrice: number
  availabilityStatus: string
  segments: EventSegment[]
  venue: Venue
  }
  
  export interface EventSegment {
    id: number
    name: string
    bannerImage: string
    segmentType: string
    startDateTime: string
    endDateTime: string
    team1?: string
    team1Logo?: string
    team2?: string
    team2Logo?: string
  }

  export interface Venue {
    id: number;
    name: string;
    location: string;
  }

  export interface EventDetails {
    id: number
    eventId: string
    eventName: string
    bannerImage: string
    eventStartDateTime: string
    eventEndDateTime: string
    ticketAvailabilityStartDateTime?: string
    ticketSellingStartDateTime: string
    ticketSellingStopDateTime: string
    minimumPrice: number
    availabilityStatus: string
    vat: number
    isVatInclusive: boolean
    isVatPercentage: boolean
    segments: EventSegment[]
    venue: Venue
  }

