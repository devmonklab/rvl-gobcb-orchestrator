import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { QueryModel } from '../../../../shared/models/query.model';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService, TreeNode } from 'primeng/api';
import { EventService } from '../../../events/services/event.service';
import { ProgramVenuesDetailsService } from '../../services/program-venues-details.service';
import { VenueManagementService } from '../../../venue-management/services/venue-management.service';
import { VenueSyncStatusResponse } from '../../../../shared/models/venue-sync-status.model';
import {
  ProgramVenueDetails,
  VenueGallery,
  GalleryBlock,
  BlockLevel
} from '../../models/programVenueDetails.model';

@Component({
  selector: 'app-program-venue-details',
  standalone: false,
  templateUrl: './program-venue-details.component.html',
  styleUrl: './program-venue-details.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProgramVenueDetailsComponent {
  queryModel: QueryModel = new QueryModel(0, 10);
  files!: TreeNode[];
  treeData: TreeNode[] = [];
  loading: boolean = true;
  programs: ProgramVenueDetails[] = [];
  private expandedNodeKeys = new Set<string>();

  programId: number = 0;
  venueId: number = 0;
  displaySeatDialog: boolean = false;
  seats: string = '';
  availableSeats: string[] = [];
  seatsValue: string = '';
  invalidSeatsError: boolean = false;
  duplicateWithPreviousError: boolean = false;
  selectedLevelKey: string = '';
  currentRow: any;
  noSuchSeatsError: boolean = false;
  isAddMode: boolean = true;
  stateOptions: any[] = [{ label: 'Add', value: true }, { label: 'Remove', value: false }];
  selectedGalleryName: string = '';
  selectedBlockName: string = '';
  selectedLevelName: string = '';
  private treeNodeCache = new Map<number, TreeNode>();
  isVenueSynced: boolean = false;
  isProgramVenueDetailsAvailable: boolean = false;

  constructor(
    private readonly router: Router,
    private readonly cdr: ChangeDetectorRef,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private route: ActivatedRoute,
    private readonly eventService: EventService,
    private readonly programVenuesDetailsService: ProgramVenuesDetailsService,
    private readonly venueManagementService: VenueManagementService
  ) {
    this.files = [];
  }

  ngOnInit() {
    this.route.queryParams.subscribe((params) => {
      this.programId = +params['programId'];
      this.venueId = +params['venueId'];
      if (this.programId && this.venueId) {
        this.getVenueSyncStatus();
        } else {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Program ID or Venue ID is missing. Please select a program and venue.',
        });
        console.error('Program ID or Venue ID is missing.');
      }
    });

    this.getGalleryData();
  }

  getGalleryData() {
    this.saveExpansionState();
    this.programVenuesDetailsService.getGalleryData(this.programId, this.venueId).subscribe({
      next: (res: any) => {
        this.treeData = this.transformData(res.body);
        this.restoreExpansionState();
        this.cdr.detectChanges();
        this.loading = false;
        this.isProgramVenueDetailsAvailable = this.treeData.length > 0;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        this.cdr.detectChanges();
      },
    });
  }

  getVenueSyncStatus() {
    this.venueManagementService.getVenueSyncStatus(this.programId, this.venueId).subscribe({
      next: (response: VenueSyncStatusResponse) => {
        this.isVenueSynced = !response.NeedsSync;
      },
      error: (err: any) => {
        this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        this.cdr.detectChanges();
      },
    });
  }

  showSeatDetails(seats: string, galleryName: string, blockName: string, levelName: string, row: any) {
    //this.seats = seats;
    this.seatsValue = '';
    this.availableSeats = seats.split(',').map(seat => seat.trim());
    this.isAddMode = true; 
    this.displaySeatDialog = true;
    this.selectedGalleryName = galleryName;
    this.selectedBlockName = blockName;
    this.selectedLevelName = levelName;
    this.currentRow = row;
    //this.selectedLevelKey = `${galleryName}-${blockName}-${levelName}`;
  }

  validateSeats() {
    this.noSuchSeatsError = false;
    const trimmed = this.seatsValue.trim();
    const seatPattern = /^[A-Z]+[0-9]+$/;
    const startsOrEndsWithComma = trimmed.startsWith(',') || trimmed.endsWith(',');
    const containsLowercase = /[a-z]/.test(this.seatsValue);
    const seatsArray = trimmed.split(',').map((s: string) => s.trim()).filter((s: string) => s !== '');
    const uniqueSeats = new Set(seatsArray);
    const hasInvalidFormat = seatsArray.some(seat => !seatPattern.test(seat));

    // Check for duplicates with existing seats when in add mode
    this.duplicateWithPreviousError = seatsArray.some(seat => this.availableSeats.includes(seat));

    // Check for duplicate seats within input
    const duplicateSeatsError = seatsArray.length !== uniqueSeats.size;

    this.invalidSeatsError = hasInvalidFormat || startsOrEndsWithComma || containsLowercase || duplicateSeatsError;

    if (!this.isAddMode && seatsArray.length > 0) {
      const notFound = seatsArray.some(seat => !this.availableSeats.includes(seat));
      this.noSuchSeatsError = notFound;
    }
  }

  confirmSeats() {
    if (this.isAddMode) {
      this.addSeats();
    } else {
      this.removeSeats();
    }
  }

  addSeats() {
    this.noSuchSeatsError = false;

    if (this.duplicateWithPreviousError || this.invalidSeatsError) return;

    const newSeats = this.seatsValue.split(',').map(s => s.trim().toUpperCase()).filter(s => s);
    const uniqueNewSeats = newSeats.filter(seat => !this.availableSeats.includes(seat));

    if (uniqueNewSeats.length !== newSeats.length) {
      this.duplicateWithPreviousError = true;
      return;
    }

    this.availableSeats = [...this.availableSeats, ...uniqueNewSeats];
    if (this.currentRow) {
      this.currentRow.totalSeats = this.availableSeats.length;
    }
    this.showConfirmation(() => {
      this.updateProgramVenueDetailsOnlyForSeats(this.currentRow, true);
      this.displaySeatDialog = false;
    }, this.currentRow, 'seats', 'Are you sure you want to add seats?');
    // this.onSeatsChange(this.currentRow);
  }

  removeSeats() {
    this.duplicateWithPreviousError = false;

    if (this.noSuchSeatsError || this.invalidSeatsError) return;

    const seatsToRemove = this.seatsValue.split(',').map(s => s.trim().toUpperCase()).filter(s => s);
    const validSeatsToRemove = seatsToRemove.filter(seat => this.availableSeats.includes(seat));

    if (validSeatsToRemove.length !== seatsToRemove.length) {
      this.noSuchSeatsError = true;
      return;
    }

    this.availableSeats = this.availableSeats.filter(seat => !validSeatsToRemove.includes(seat));
    if (this.currentRow) {
      this.currentRow.totalSeats = this.availableSeats.length;
    }
    this.showConfirmation(() => {
      this.updateProgramVenueDetailsOnlyForSeats(this.currentRow, false);
      this.displaySeatDialog = false;
    }, this.currentRow, 'seats', 'Are you sure you want to remove seats?');
    //this.onSeatsChange(this.currentRow);
  }

  updateSeats() {
    const seatsString = this.availableSeats.join(',');
    const [galleryId, blockId, levelId] = this.selectedLevelKey.split('-').map(Number);
    const level = this.getLevelGroup(galleryId, blockId, levelId);
    if (level) {
      level.get('seats')?.setValue(seatsString);
      level.get('hasSeats')?.setValue(this.availableSeats.length > 0);
      level.get('seatingCapacity')?.setValue(this.availableSeats.length);
    }
    this.displaySeatDialog = false;
  }

  getLevelGroup(galleryId: number, blockId: number, levelId: number): any {
    const galleryNode = this.treeData.find(node => node.data.id === galleryId);
    if (!galleryNode) return null;

    const blockNode = galleryNode.children?.find(node => node.data.id === blockId);
    if (!blockNode) return null;

    const levelNode = blockNode.children?.find(node => node.data.id === levelId);
    if (!levelNode) return null;

    return {
      get: (key: string) => {
        switch (key) {
          case 'seats':
            return { setValue: (value: string) => levelNode.data.seats = value };
          case 'hasSeats':
            return { setValue: (value: boolean) => levelNode.data.hasSeats = value };
          case 'seatingCapacity':
            return { setValue: (value: number) => levelNode.data.totalSeats = value };
          default:
            return null;
        }
      }
    };
  }

  transformSeatPricingData(data: any[]) {
    return data.map(item => {
      const level = item.blockLevel || {};
      return {
        id: item.id,
        galleryName: item.venueGallery?.name || '',
        blockName: item.galleryBlock?.name || '',
        levelName: level.name || '',
        entryGates: (level.blockLevelEntrieGates || [])
          .filter((gate: any) => gate.isActive)
          .map((gate: any) => gate.name),
        miniGates: (level.blockLevelMiniGates || [])
          .filter((gate: any) => gate.isActive)
          .map((gate: any) => gate.name),
        currency: item.currency?.code || '',
        price: item.pricePerSeat,
        isActive: item.isActive
      };
    });
  }

  keepUniqueData(data: any[]) {
    return data.map(item => {
      const filteredGalleryBlocks = item.venueGallery.galleryBlocks.filter(
        (block: any) => block.id === item.galleryBlockId && block.venueGalleryId === item.venueGallaryId
      );

      const filteredBlockLevels = filteredGalleryBlocks.map((block: any) => ({
        ...block,
        blockLevels: block.blockLevels.filter(
          (level: any) => level.id === item.blockLevelId && level.venueGalleryId === item.venueGallaryId && level.galleryBlockId === item.galleryBlockId
        ),
      }));

      return {
        ...item,
        venueGallery: {
          ...item.venueGallery,
          galleryBlocks: filteredGalleryBlocks,
        },
        galleryBlock: {
          ...item.galleryBlock,
          blockLevels: filteredBlockLevels.flatMap((block: any) => block.blockLevels),
        },
        blockLevel: filteredBlockLevels.flatMap((block: any) => block.blockLevels).find((level: any) => level.id === item.blockLevelId),
      };
    });
  }


  transformData(apiData: any[]): TreeNode[] {
  const groupedGalleries = new Map<number, { node: TreeNode, blocksMap: Map<number, TreeNode> }>();

    apiData.forEach(item => {
      const galleryId = item.venueGallery.id;
      const blockId = item.galleryBlock.id;
      const levelId = item.blockLevel.id;

    // --- GALLERY LEVEL ---
    if (!groupedGalleries.has(galleryId)) {
      groupedGalleries.set(galleryId, {
        node: {
          data: {
            id: item.id,
            name: item.venueGallery.name,
            type: 'gallery',
            nodeKey: `gallery-${item.venueGallery.name}-${item.id}`,
            isEnabled: item.isGalleryActive,
            isSellable: item.isGallerySellable,
            isSeatMapped: item.isSeatMappedInGallery,
            entryGates: '-',
            miniGates: '-',
            totalSeats: 0,
            basePrice: item.pricePerSeat || 0,
            galleryName: item.venueGallery.name,
          },
          expanded: false,
          children: [],
        },
        blocksMap: new Map<number, TreeNode>(),
      });
    }

      const { node: galleryNode, blocksMap } = groupedGalleries.get(galleryId)!;

    // --- BLOCK LEVEL ---
    let blockNode = blocksMap.get(blockId);
    if (!blockNode) {
      blockNode = {
        data: {
          id: item.id,
          name: item.galleryBlock.name,
          type: 'block',
          nodeKey: `block-${item.galleryBlock.name}-${item.id}`,
          isEnabled: item.isBlockActive,
          isSellable: item.isBlockSellable,
          isSeatMapped: item.isSeatMappedInBlock,
          totalSeats: 0,
          basePrice: item.pricePerSeat || 0,
          galleryName: item.venueGallery.name,
          blockName: item.galleryBlock.name,
        },
        expanded: false,
        children: [],
      };
      blocksMap.set(blockId, blockNode);
    }

    // --- LEVEL NODE ---
    const level = item.blockLevel;
    const levelNode: TreeNode = {
      data: {
        id: item.id,
        name: level.name,
        type: 'level',
        nodeKey: `level-${level.name}-${item.id}`,
        isEnabled: item.isLevelActive,
        isSellable: item.isLevelSellable,
        isSeatMapped: item.isSeatMappedInLevel,
        hasSeats: item.hasSeats,
        seats: item.seats,
        totalSeats: item.seatingCapacity,
        basePrice: item.pricePerSeat || 0,
        entryGates: level.blockLevelEntrieGates ?.filter((g: any) => g.isActive).map((g: any) => g.name).join(', ') || '-',
        miniGates: level.blockLevelMiniGates?.filter((g: any) => g.isActive).map((g: any) => g.name).join(', ') || '-',
        galleryName: item.venueGallery.name,
        blockName: item.galleryBlock.name,
        levelName: level.name,
      },
      expanded: false,
      children: [],

    };

      blockNode.children!.push(levelNode);
      blockNode.data.totalSeats += level.seatingCapacity || 0;
      galleryNode.data.totalSeats += level.seatingCapacity || 0;
    });

    // After processing, populate galleryNode.children with blocks from map
    const result: TreeNode[] = [];
    groupedGalleries.forEach(({ node, blocksMap }) => {
      node.children = Array.from(blocksMap.values());
      result.push(node);
    });

  return result;
}

  private saveExpansionState() {
    this.expandedNodeKeys.clear();
    this.collectExpandedNodes(this.treeData);
  }

  private collectExpandedNodes(nodes: TreeNode[]) {
    nodes.forEach(node => {
      if (node.expanded) {
        this.expandedNodeKeys.add(node.data.nodeKey);
      }
      if (node.children && node.children.length > 0) {
        this.collectExpandedNodes(node.children);
      }
    });
  }

  private restoreExpansionState() {
    this.restoreNodeExpansion(this.treeData);
  }

  private restoreNodeExpansion(nodes: TreeNode[]) {
    nodes.forEach(node => {
      const nodeKey = node.data.nodeKey;
      if (this.expandedNodeKeys.has(nodeKey)) {
        node.expanded = true;
      }
      if (node.children && node.children.length > 0) {
        this.restoreNodeExpansion(node.children);
      }
    });
  }


  // transformData(apiData: ProgramVenueDetails[]): TreeNode[] {
  //   return apiData.map((item) => {
  //     const venueGallery = item.venueGallery;

  //     debugger

  //     if (!venueGallery) {
  //       return {
  //         data: {
  //           name: 'No Gallery Data',
  //           type: 'gallery',
  //           isEnabled: false,
  //           isSellable: false,
  //           isSeatMapped: false,
  //           entryGates: 'None',
  //           miniGates: 'None',
  //           totalSeats: 0,
  //           basePrice: item.pricePerSeat || 0,
  //         },
  //         expanded: false,
  //         children: [],
  //       };
  //     }
  //     return {
  //       data: {
  //         id: item.id,//id: `gallery-${item.id}`,
  //         name: venueGallery.name,
  //         type: 'gallery',
  //         isEnabled: item.isGalleryActive,
  //         isSellable: item.isGallerySellable,
  //         isSeatMapped: item.isSeatMappedInGallery,
  //         entryGates: '-', //this.getEntryGates(venueGallery),
  //         miniGates: '-', //this.getMiniGates(venueGallery),
  //         totalSeats: item.seatingCapacity | 0, //this.getTotalSeats(venueGallery),
  //         basePrice: item.pricePerSeat || 0,
  //       },
  //       expanded: false,
  //       children: this.getGalleryBlocks(venueGallery.galleryBlocks, item),
  //     };
  //   });
  // }

  private getGalleryBlocks(blocks: GalleryBlock[] | undefined, item: ProgramVenueDetails): TreeNode[] {
    if (!blocks) return [];

    return blocks.map((block) => ({
      data: {
        id: item.id,//id: `block-${block.id || item.id}`,
        name: block.name,
        type: 'block',
        isEnabled: item.isBlockActive,
        isSellable: item.isBlockSellable,
        isSeatMapped: item.isSeatMappedInBlock,
        entryGates: '-', //this.getBlockEntryGates(block),
        miniGates: '-', //this.getBlockMiniGates(block),
        totalSeats: item.seatingCapacity | 0, //this.getBlockTotalSeats(block),
        basePrice: item.pricePerSeat || 0,
      },
      children: this.getBlockLevels(block.blockLevels, item),
    }));
  }

  private getBlockLevels(levels: BlockLevel[] | undefined, item: ProgramVenueDetails): TreeNode[] {
    if (!levels) return [];

    return levels.map((level) => ({
      data: {
        id: item.id,//id: `level-${level.id || item.id}`,
        name: level.name,
        type: 'level',
        isEnabled: item.isLevelActive,
        isSellable: item.isLevelSellable,
        isSeatMapped: item.isSeatMappedInLevel,
        entryGates: this.getLevelEntryGates(level),
        miniGates: this.getLevelMiniGates(level),
        totalSeats: item.seatingCapacity | 0,
        basePrice: item.pricePerSeat || 0,
      },
    }));
  }
  //Please do not remove bellow 6 unused functions, they might need in future.
  private getEntryGates(gallery: VenueGallery): string {
    if (!gallery.galleryBlocks) return '-';

    const gates: string[] = [];
    gallery.galleryBlocks.forEach((block) => {
      if (block.blockLevels) {
        block.blockLevels.forEach((level) => {
          if (level.blockLevelEntrieGates) {
            gates.push(...level.blockLevelEntrieGates.map((g) => g.name));
          }
        });
      }
    });
    return gates.length ? gates.join(', ') : '-';
  }

  private getMiniGates(gallery: VenueGallery): string {
    if (!gallery.galleryBlocks) return '-';

    const gates: string[] = [];
    gallery.galleryBlocks.forEach((block) => {
      if (block.blockLevels) {
        block.blockLevels.forEach((level) => {
          if (level.blockLevelMiniGates) {
            gates.push(...level.blockLevelMiniGates.map((g) => g.name));
          }
        });
      }
    });
    return gates.length ? gates.join(', ') : '-';
  }

  private getTotalSeats(gallery: VenueGallery): number {
    if (!gallery.galleryBlocks) return 0;

    return gallery.galleryBlocks.reduce((sum, block) => {
      const blockSeats = block.blockLevels?.reduce((levelSum, level) => levelSum + (level.seatingCapacity || 0), 0) || 0;
      return sum + blockSeats;
    }, 0);
  }

  private getBlockEntryGates(block: GalleryBlock): string {
    if (!block.blockLevels) return '-';

    const gates: string[] = [];
    block.blockLevels.forEach((level) => {
      if (level.blockLevelEntrieGates) {
        gates.push(...level.blockLevelEntrieGates.map((g) => g.name));
      }
    });
    return gates.length ? gates.join(', ') : '-';
  }

  private getBlockMiniGates(block: GalleryBlock): string {
    if (!block.blockLevels) return '-';

    const gates: string[] = [];
    block.blockLevels.forEach((level) => {
      if (level.blockLevelMiniGates) {
        gates.push(...level.blockLevelMiniGates.map((g) => g.name));
      }
    });
    return gates.length ? gates.join(', ') : '-';
  }

  private getBlockTotalSeats(block: GalleryBlock): number {
    if (!block.blockLevels) return 0;
    return block.blockLevels.reduce((sum, level) => sum + (level.seatingCapacity || 0), 0);
  }

  private getLevelEntryGates(level: BlockLevel): string {
    if (!level.blockLevelEntrieGates) return '-';
    return level.blockLevelEntrieGates.map((g) => g.name).join(', ') || '-';
  }

  private getLevelMiniGates(level: BlockLevel): string {
    if (!level.blockLevelMiniGates) return '-';
    return level.blockLevelMiniGates.map((g) => g.name).join(', ') || '-';
  }
  updateProgramVenueDetailsOnlyForSeats(row: any, isAdded: boolean) {
    const id = row.id | 0;

    let payload = {
      id: id,
      seats: this.availableSeats.join(','),
      seatingCapacity: this.availableSeats.length,
    };

    this.programVenuesDetailsService.updateProgramVenueDetails(id, payload).subscribe({
      next: (response) => {
        let msg = '';
        if (isAdded) {
          msg = 'Seats were successfully added to this level of the Program Venue Details.';
        } else {
          msg = 'Seats were successfully removed from this level of the Program Venue Details.';
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: msg
        });
        this.getGalleryData();
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to update venue details.'
        });
        console.error('Update failed', error);
      },
    });
  }
  updateProgramVenueDetails(row: any) {
    const id = row.id | 0;

    let payload = {};

    if (row.type == 'gallery') {
      payload = {
        id: id,
        isGalleryActive: row.isEnabled,
        isSeatMappedInGallery: row.isSeatMapped,
        isGallerySellable: row.isSellable,
      };
    } else if (row.type == 'block') {
      payload = {
        id: id,
        isBlockActive: row.isEnabled,
        isSeatMappedInBlock: row.isSeatMapped,
        isBlockSellable: row.isSellable,
      };
    } else {
      payload = {
        id: id,
        isLevelActive: row.isEnabled,
        isSeatMappedInLevel: row.isSeatMapped,
        isLevelSellable: row.isSellable,
        seatingCapacity: row.totalSeats || 0,
        pricePerSeat: row.basePrice || 0,
      };
    }

    this.programVenuesDetailsService.updateProgramVenueDetails(id, payload).subscribe({
      next: (response) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Venue details updated successfully.'
        });
        this.getGalleryData();
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to update venue details.'
        });
        console.error('Update failed', error);
      },
    });
  }

  updateProgramVenueDetailsWithoutRefresh(row: any) {
    const id = row.id | 0;

    let payload = {};

    if (row.type == 'gallery') {
      payload = {
        id: id,
        isGalleryActive: row.isEnabled,
        isSeatMappedInGallery: row.isSeatMapped,
        isGallerySellable: row.isSellable,
      };
    } else if (row.type == 'block') {
      payload = {
        id: id,
        isBlockActive: row.isEnabled,
        isSeatMappedInBlock: row.isSeatMapped,
        isBlockSellable: row.isSellable,
      };
    } else {
      payload = {
        id: id,
        isLevelActive: row.isEnabled,
        isSeatMappedInLevel: row.isSeatMapped,
        isLevelSellable: row.isSellable,
        seatingCapacity: row.totalSeats || 0,
        pricePerSeat: row.basePrice || 0,
      };
    }

    this.programVenuesDetailsService.updateProgramVenueDetails(id, payload).subscribe({
      next: (response) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Venue details updated successfully.'
        });
        this.cdr.detectChanges();
        // Don't call getGalleryData() here to avoid refreshing the tree
      },
      error: (error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error?.error?.title || 'Failed to update venue details.'
        });
        console.error('Update failed', error);
        // Revert the change if API call fails
        this.getGalleryData();
        this.cdr.detectChanges();
      },
    });
  }
  onEnabledChange(row: any, event: any) {
    const newValue = event.checked;
    row.isEnabled = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(() => this.updateProgramVenueDetailsWithoutRefresh(row), row, 'enabled', 'Are you sure you want to change the enabled status?');
  }
  onSellabledChange(row: any, event: any) {
    const newValue = event.checked;
    row.isSellable = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(() => this.updateProgramVenueDetailsWithoutRefresh(row), row, 'sellable', 'Are you sure you want to change the sellable status?');
  }
  onSeatMappedChange(row: any, event: any) {
    const newValue = event.checked;
    row.isSeatMapped = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(() => this.updateProgramVenueDetailsWithoutRefresh(row), row, 'seatMapped', 'Are you sure you want to change the seat mapped status?');
  }

  onEnabledChangeNative(row: any, event: any) {
    const newValue = event.target.checked;
    const oldValue = row.isEnabled;
    row.isEnabled = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(
      () => this.updateProgramVenueDetailsWithoutRefresh(row),
      row,
      'enabled',
      'Are you sure you want to change the enabled status?',
      () => {
        // Reset to old value if user clicks No
        row.isEnabled = oldValue;
        this.cdr.detectChanges();
      }
    );
  }
  onSellabledChangeNative(row: any, event: any) {
    const newValue = event.target.checked;
    const oldValue = row.isSellable;
    row.isSellable = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(
      () => this.updateProgramVenueDetailsWithoutRefresh(row),
      row,
      'sellable',
      'Are you sure you want to change the sellable status?',
      () => {
        // Reset to old value if user clicks No
        row.isSellable = oldValue;
        this.cdr.detectChanges();
      }
    );
  }
  onSeatMappedChangeNative(row: any, event: any) {
    const newValue = event.target.checked;
    const oldValue = row.isSeatMapped;
    row.isSeatMapped = newValue;
    this.cdr.detectChanges();
    this.showConfirmation(
      () => this.updateProgramVenueDetailsWithoutRefresh(row),
      row,
      'seatMapped',
      'Are you sure you want to change the seat mapped status?',
      () => {
        // Reset to old value if user clicks No
        row.isSeatMapped = oldValue;
        this.cdr.detectChanges();
      }
    );
  }
  showConfirmation(onAccept: () => void, row: any, field: string, message: string, onReject?: () => void) {
    this.confirmationService.confirm({
      message: message,
      header: 'Change Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',

      accept: onAccept,
      reject: () => {
        if (onReject) {
          onReject(); // Use the provided reset callback
        } else {
          // Fallback for old PrimeNG toggle handlers
          if(field === 'enabled') {
            row.isEnabled = !row.isEnabled;
          }
          else if(field === 'sellable') {
            row.isSellable = !row.isSellable;
          }
          else {
            row.isSeatMapped = !row.isSeatMapped;
          }
        }
      },
    });
  }

  onSeatsOrPriceChange(rowData: any) {
    if (rowData.type === 'level') {
      this.updateProgramVenueDetails(rowData);
      //console.log('Seat or Price changed:', rowData);
    }
  }
  syncProgramVenueDetails() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to sync Program Venue Details Data?',
      header: 'Change Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: 'p-button-success p-button-text',
      rejectButtonStyleClass: 'p-button-text p-button-text',
      acceptIcon: 'none',
      rejectIcon: 'none',
      accept: () => {
        this.programVenuesDetailsService.generateProgramVenuesDetails(this.programId, this.venueId).subscribe({
          next: (res) => {
            this.getGalleryData();
            this.isVenueSynced = true;
            this.isProgramVenueDetailsAvailable = true;
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Program venue details synced successfully.',
            });
          },
          error: (error) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: error?.error?.title || 'Failed to generate program venue details.',
            });
          }
        });
      },
      reject: () => {
        // No action on reject
      },
    });
  }

  trackByNodeKey(index: number, node: TreeNode): any {
    return node.data ? node.data.nodeKey : index;
  }
}
