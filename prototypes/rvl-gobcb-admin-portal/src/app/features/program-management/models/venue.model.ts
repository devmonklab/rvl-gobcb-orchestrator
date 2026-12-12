export interface Venue {
  id: number;
  type: string;
  shortName: string;
  name: string;
  location: string;
  svgMapImage: string;
  totalCapacity: number;
  venueGalleries: VenueGallery[];
}

export interface VenueGallery {
  id: number;
  venueId: number;
  name: string;
  seatType: string;
  isSeatMapped: boolean;
  isSellable: boolean;
  isActive: boolean;
  svgKey: string;
  ticketColor: string;
  galleryBlocks: GalleryBlock[];
}

export interface GalleryBlock {
  id: number;
  venueId: number;
  venueGalleryId: number;
  name: string;
  isSeatMapped: boolean;
  isSellable: boolean;
  isActive: boolean;
  svgKey: string;
  galleryBlockEntryGates: any; // Replace 'any' if structure known
  blockLevels: BlockLevel[];
}

export interface BlockLevel {
  id: number;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  name: string;
  seatingCapacity: number;
  isSeatMapped: boolean;
  isSellable: boolean;
  isActive: boolean;
  svgKey: string;
  blockLevelEntrieGates: EntryGate[];
  blockLevelMiniGates: MiniGate[];
}

export interface EntryGate {
  id: number;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  blockLevelId: number;
  name: string;
  isActive: boolean;
}

export interface MiniGate {
  id: number;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  blockLevelId: number;
  name: string;
  isActive: boolean;
}
