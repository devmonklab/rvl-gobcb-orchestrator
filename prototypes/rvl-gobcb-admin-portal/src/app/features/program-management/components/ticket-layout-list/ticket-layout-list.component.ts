import { Component, Input, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { ConfirmationService, LazyLoadMeta, MessageService } from 'primeng/api';
import { CommonService } from '../../../../shared/services/common.service';
import { QueryModel } from '../../../../shared/models/query.model';
import {TeamsManagementService} from '../../services/teams-management.service';
import { Router } from '@angular/router';
import { Subject, throttleTime } from 'rxjs';
import {TicketLayoutService} from '../../services/ticket-layout.service';
import { TicketAttributesService } from '../../services/ticket-attributes.service';
import { ProgramManagementService } from '../../services/program-management.service';

export interface TicketAttributes {
  showGallery: boolean;
  showBlock: boolean;
  showLevelRow: boolean;
  showEntryGate: boolean;
  showMiniGate: boolean;
  showVenueName: boolean;
  showSegmentDateTime: boolean;
  showTicketType: boolean;      // NEW
  showEntryTime: boolean;        // NEW
  showExitTime: boolean;         // NEW
  venueType?: string;            // NEW
  [key: string]: any;
}

@Component({
  selector: 'app-ticket-layout-list',
  standalone: false,
  templateUrl: './ticket-layout-list.component.html',
  styleUrl: './ticket-layout-list.component.scss'
})
export class TicketLayoutListComponent implements OnInit, OnChanges {
  @Input() programId: number = 0;
  venues : any[] = [];
  ticketAttributeId: number = 0;
  venueType: string = "Stadium";                              // NEW
  isExhibitionHall: boolean = false;                          // NEW
  attributeOrderExhibitionHall: string[] = [];                // NEW
  // Controls visibility of the Ticket Attributes dialog
  ticketAttributesVisible: boolean = false;
  // Strongly-typed ticket attributes and safe defaults
  // Default values used until server response arrives
  private readonly defaultTicketAttributes: TicketAttributes = {
    showGallery: false,
    showBlock: false,
    showLevelRow: false,
    showEntryGate: false,
    showMiniGate: false,
    showVenueName: false,
    showSegmentDateTime: false,
    showTicketType: false,         // NEW
    showEntryTime: false,          // NEW
    showExitTime: false,           // NEW
    venueType: "Stadium"           // NEW
  };

  // Bound ticket attributes as requested (initialized to defaults)
  ticketAttributes: TicketAttributes = { ...this.defaultTicketAttributes };

  // Ordered list for preview and drag-drop. Each item corresponds to a key in ticketAttributes
  attributeOrder: string[] = [
    'showGallery',
    'showBlock',
    'showLevelRow',
    'showEntryGate',
    'showMiniGate'
  ];
  constructor(
    private readonly commonService: CommonService,
    private ticketLayoutService: TicketLayoutService,
    private ticketAttributesService: TicketAttributesService,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly router: Router,
    private readonly programManagementService: ProgramManagementService
  ) { }
  ngOnInit() {
    // If programId was already provided before init, fetch data
    if (this.programId && this.programId > 0) {
      this.fetchVenues(this.programId);
      this.fetchTicketAttributes(this.programId);
    }
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['programId'] && changes['programId'].currentValue) {
      const id = changes['programId'].currentValue;
      this.fetchVenues(id);
      this.fetchTicketAttributes(id);
    }
  }
  fetchVenues(programId: number) {
    this.ticketLayoutService.getVenuesByProgramId(programId).subscribe((data: any) => {
      this.venues = data;
    });
  }
  viewVenueDetails(programId: number, venueId: number) {
    this.router.navigate(['/program-management/configuration'], { queryParams: { programId, venueId } });
  }
  fetchTicketAttributes(programId?: number) {
    const id = (typeof programId === 'number' && programId > 0) ? programId : (this.programId || 0);
    if (!id) {
      return;
    }

    this.ticketAttributesService.getTicketAttributes(id).subscribe((data: any) => {
      const server = data || {};

      // NEW: Extract venue type
      this.venueType = "Stadium"; // AS this code will use on BCB so we set stadium type here Stadium to avoid error
      this.isExhibitionHall = this.venueType === "Exhibition Hall";

      this.ticketAttributeId = server.id || 0;

      // NEW: Conditional boolean mapping
      const boolMap: { [clientKey: string]: string } = {
        showGallery: 'ShowGallery',
        showBlock: 'ShowBlock',
        showLevelRow: 'ShowLevelRow',
        showEntryGate: 'ShowEntryGate',
        showMiniGate: 'ShowMiniGate',
        showVenueName: 'ShowVenueName',
        showSegmentDateTime: 'ShowSegmentDateTime',
        // Add DITF fields if Exhibition Hall
        ...(this.isExhibitionHall && {
          showTicketType: 'ShowTicketType',
          showEntryTime: 'ShowEntryTime',
          showExitTime: 'ShowExitTime'
        })
      };

      // Build ticket attributes
      const newAttrs: TicketAttributes = { ...this.defaultTicketAttributes };
      Object.keys(boolMap).forEach((clientKey) => {
        const serverKey = boolMap[clientKey];
        if (Object.prototype.hasOwnProperty.call(server, serverKey)) {
          newAttrs[clientKey] = !!server[serverKey];
        } else if (Object.prototype.hasOwnProperty.call(server, clientKey)) {
          newAttrs[clientKey] = !!server[clientKey];
        }
      });
      this.ticketAttributes = newAttrs;

      // NEW: Standard hierarchy priority mapping
      const priorityMapServer: { [clientKey: string]: string } = {
        showGallery: 'GalleryPriority',
        showBlock: 'BlockPriority',
        showLevelRow: 'LevelRowPriority',
        showEntryGate: 'EntryGatePriority',
        showMiniGate: 'MiniGatePriority'
      };

      // NEW: Exhibition Hall priority mapping
      const priorityMapExhibitionHall: { [clientKey: string]: string } = {
        showTicketType: 'TicketTypePriority',
        showEntryTime: 'EntryTimePriority',
        showExitTime: 'ExitTimePriority'
      };

      // Compute standard hierarchy order
      const ordered = Object.keys(priorityMapServer)
        .map(clientKey => {
          const pKey = priorityMapServer[clientKey];
          const altKey = pKey && pKey.length > 0 ? pKey.charAt(0).toLowerCase() + pKey.slice(1) : pKey;
          const raw = server[pKey] ?? server[altKey];
          const num = raw !== undefined && raw !== null ? Number(raw) : NaN;
          const priority = Number.isFinite(num) ? num : null;
          return { key: clientKey, priority };
        })
        .sort((a, b) => {
          const pa = a.priority ?? Number.MAX_SAFE_INTEGER;
          const pb = b.priority ?? Number.MAX_SAFE_INTEGER;
          if (pa === pb) {
            return this.attributeOrder.indexOf(a.key) - this.attributeOrder.indexOf(b.key);
          }
          return pa - pb;
        })
        .map(x => x.key);

      this.attributeOrder = [...ordered];

      // NEW: Compute Exhibition Hall order if applicable
      if (this.isExhibitionHall) {
        const orderedExhibitionHall = Object.keys(priorityMapExhibitionHall)
          .map(clientKey => {
            const pKey = priorityMapExhibitionHall[clientKey];
            const altKey = pKey && pKey.length > 0 ? pKey.charAt(0).toLowerCase() + pKey.slice(1) : pKey;
            const raw = server[pKey] ?? server[altKey];
            const num = raw !== undefined && raw !== null ? Number(raw) : NaN;
            const priority = Number.isFinite(num) ? num : null;
            return { key: clientKey, priority };
          })
          .sort((a, b) => {
            const pa = a.priority ?? Number.MAX_SAFE_INTEGER;
            const pb = b.priority ?? Number.MAX_SAFE_INTEGER;
            if (pa === pb) {
              return ['showTicketType', 'showEntryTime', 'showExitTime'].indexOf(a.key) -
                     ['showTicketType', 'showEntryTime', 'showExitTime'].indexOf(b.key);
            }
            return pa - pb;
          })
          .map(x => x.key);

        this.attributeOrderExhibitionHall = [...orderedExhibitionHall];
      }

      try { console.debug('TicketAttributes GET', server); } catch (e) {}
    });
  }

  showTicketAttributesDialog() {
    this.ticketAttributesVisible = true;
  }

  closeTicketAttributesDialog() {
    this.ticketAttributesVisible = false;
  }

  onToggleAttribute(key: string, checked: boolean) {
    this.ticketAttributes[key] = checked;
  }

  // Simple reorder handler for drag-drop: newOrder is an array of keys
  onReorderAttributes(newOrder: string[]) {
    this.attributeOrder = [...newOrder];
  }

  updateTicketAttributes() {
    // Validate: Cannot update ticket attributes during active events
    if (!this.programId || this.programId <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Program ID is not available.'
      });
      return;
    }

    // Fetch events for the program to check if any are active
    this.programManagementService.getEventsByProgramId(this.programId).subscribe({
      next: (events: any[]) => {
        // Check if any event is active
        const hasActiveEvents = events && events.length > 0 && events.some((event: any) => event.isActive);

        if (hasActiveEvents) {
          this.messageService.add({
            severity: 'error',
            summary: 'Update Restricted',
            detail: 'Cannot update ticket attributes during active event time.'
          });
          return;
        }

        // Proceed with the update if no active events
        this.performUpdateTicketAttributes();
      },
      error: (err) => {
        console.error('Error fetching events:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to validate active events. Please try again.'
        });
      }
    });
  }

  private performUpdateTicketAttributes() {
    const payload: any = {};

    // NEW: Conditional payload building based on venue type
    if (!this.isExhibitionHall) {
      // STADIUM: Standard hierarchy fields
      payload.ShowGallery = !!this.ticketAttributes.showGallery;
      payload.ShowBlock = !!this.ticketAttributes.showBlock;
      payload.ShowLevelRow = !!this.ticketAttributes.showLevelRow;
      payload.ShowEntryGate = !!this.ticketAttributes.showEntryGate;
      payload.ShowMiniGate = !!this.ticketAttributes.showMiniGate;
      payload.ShowVenueName = !!this.ticketAttributes.showVenueName;
      payload.ShowSegmentDateTime = !!this.ticketAttributes.showSegmentDateTime;

      // Priorities for standard hierarchy (1-5)
      payload.GalleryPriority = this.attributeOrder.indexOf('showGallery') + 1;
      payload.BlockPriority = this.attributeOrder.indexOf('showBlock') + 1;
      payload.LevelRowPriority = this.attributeOrder.indexOf('showLevelRow') + 1;
      payload.EntryGatePriority = this.attributeOrder.indexOf('showEntryGate') + 1;
      payload.MiniGatePriority = this.attributeOrder.indexOf('showMiniGate') + 1;
    } else {
      // EXHIBITION HALL: DITF fields
      payload.ShowTicketType = !!this.ticketAttributes.showTicketType;
      payload.ShowEntryTime = !!this.ticketAttributes.showEntryTime;
      payload.ShowExitTime = !!this.ticketAttributes.showExitTime;

      // Priorities for DITF (1-3)
      payload.TicketTypePriority = this.attributeOrderExhibitionHall.indexOf('showTicketType') + 6;
      payload.EntryTimePriority = this.attributeOrderExhibitionHall.indexOf('showEntryTime') + 6;
      payload.ExitTimePriority = this.attributeOrderExhibitionHall.indexOf('showExitTime') + 6;
    }

    const id = this.ticketAttributeId || 0;
    this.ticketAttributesService.updateTicketAttributes(id, payload).subscribe({
      next: (res) => {
        this.messageService.add({severity: 'success', summary: 'Success', detail: 'Ticket attributes updated.'});
        this.closeTicketAttributesDialog();
      },
      error: (err) => {
        this.messageService.add({severity: 'error', summary: 'Error', detail: 'Failed to update ticket attributes.'});
      }
    });
  }

  // Drag-drop helpers
  private dragSrcIndex: number | null = null;

  dragStart(event: DragEvent, index: number) {
    this.dragSrcIndex = index;
    event.dataTransfer?.setData('text/plain', String(index));
  }

  dragOver(event: DragEvent, index: number) {
    event.preventDefault();
  }

  drop(event: DragEvent, index: number) {
    event.preventDefault();
    const srcIndex = this.dragSrcIndex;
    if (srcIndex === null || srcIndex === undefined) return;

    // NEW: Use appropriate order array based on venue type
    const currentOrder = this.isExhibitionHall
      ? this.attributeOrderExhibitionHall
      : this.attributeOrder;

    const copied = [...currentOrder];
    const [moved] = copied.splice(srcIndex, 1);
    copied.splice(index, 0, moved);

    // NEW: Update appropriate array
    if (this.isExhibitionHall) {
      this.attributeOrderExhibitionHall = copied;
    } else {
      this.attributeOrder = copied;
    }

    this.dragSrcIndex = null;
  }

  getAttributeLabel(key: string) {
    const map: any = {
      // Standard hierarchy
      showGallery: 'Gallery',
      showBlock: 'Block',
      showLevelRow: 'Level/Row',
      showEntryGate: 'Entry gate',
      showMiniGate: 'Mini gate',
      showVenueName: 'Venue name',
      showSegmentDateTime: 'Segment date and time',
      // NEW: DITF (Exhibition Hall)
      showTicketType: 'Ticket Type',
      showEntryTime: 'Entry Time',
      showExitTime: 'Exit Time'
    };
    return map[key] || key;
  }
}
