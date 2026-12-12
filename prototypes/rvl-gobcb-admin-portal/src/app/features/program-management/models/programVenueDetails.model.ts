export interface ProgramVenueDetails {
  id: number;
  programId: number;
  venueId: number;
  venueGallaryId: number;
  isGalleryActive: boolean;
  isSeatMappedInGallery: boolean;
  isGallerySellable: boolean;
  galleryBlockId: number;
  isBlockActive: boolean;
  isSeatMappedInBlock: boolean;
  isBlockSellable: boolean;
  blockLevelId: number;
  isLevelActive: boolean;
  isSeatMappedInLevel: boolean;
  isLevelSellable: boolean;
  currencyId: number;
  seatingCapacity: number;
  pricePerSeat: number;
  isDeleted: boolean;
  isActive: boolean;
  createdAt: string;
  createdBy: string;
  updatedAt: string | null;
  updatedBy: string | null;
  program: any; // You can type this if you have its structure
  venue: any;   // Same here
  venueGallery: VenueGallery | null;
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
  galleryBlockEntryGates: any; // Replace if structure known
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
  blockLevelEntrieGates: BlockLevelGate[];
  blockLevelMiniGates: BlockLevelMiniGate[];
}

export interface BlockLevelGate {
  id: number;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  blockLevelId: number;
  name: string;
  isActive: boolean;
}

export interface BlockLevelMiniGate {
  id: number;
  venueId: number;
  venueGalleryId: number;
  galleryBlockId: number;
  blockLevelId: number;
  name: string;
  isActive: boolean;
}
