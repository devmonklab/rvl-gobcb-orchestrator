export interface EventDto {
  id: string;
  title: string;
  image: string;
  price: number;
  date: string;
  time: string;
  location: string;
  venue: string;
  eventType: EventType;
  availability: string;
  team1?: string;
  team1logo?: string;
  team2?: string;
  team2logo?: string;
}

export enum EventType {
  Concert = 'Concert',
  Sports = 'Sports',
}

export interface SearchEventRequest {
  pageNumber: number;
  pageSize: number;
  searchText?: string;
}
