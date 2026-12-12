export interface Level {
    name: string;
    svgKey: string;
    seatMapped: boolean;
    sellable: boolean;
    isActive: boolean;
    seatCapacity: number;
    hasSeats: boolean;
    seats: string;
  }
  
  export interface Block {
    name: string;
    svgKey: string;
    seatMapped: boolean;
    sellable: boolean;
    isActive: boolean;
    levels: Level[];
  }
  
  export interface Gallery {
    name: string;
    svgKey: string;
    seatType: string;
    seatMapped: boolean;
    sellable: boolean;
    entryGate: string;
    miniGate: string;
    isActive: boolean;
    blocks: Block[];
  }
  