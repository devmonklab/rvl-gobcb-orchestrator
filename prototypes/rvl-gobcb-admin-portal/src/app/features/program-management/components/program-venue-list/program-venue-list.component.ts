import { Component, Input } from '@angular/core';
import { TicketLayoutService } from '../../services/ticket-layout.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { Router } from '@angular/router';
import { ProgramVenuesDetailsService } from '../../services/program-venues-details.service';
import { VenueManagementService } from '../../../venue-management/services/venue-management.service';
import { VenueSyncStatusResponse } from '../../../../shared/models/venue-sync-status.model';
import { Venue } from '../../models/program.model';

interface VenueResponse {
  id: number;
  name: string;
  location: string;
  type: string;
  isSynced: boolean;
}

@Component({
  selector: 'app-program-venue-list',
  standalone: false,
  templateUrl: './program-venue-list.component.html',
  styleUrl: './program-venue-list.component.scss'
})
export class ProgramVenueListComponent {
  @Input() programId: number = 0;
  venueDetailsResponse: VenueResponse[] = [];
  venues: VenueResponse[] = [];
  venueSyncStatus: { [venueId: number]: boolean } = {};
    constructor(
      private ticketLayoutService: TicketLayoutService,
      private readonly messageService: MessageService,
      private readonly confirmationService: ConfirmationService,
      private readonly programVenueDetailsService: ProgramVenuesDetailsService,
      private readonly router: Router,
      private readonly venueManagementService: VenueManagementService
    ) { }
    ngOnInit() {
      this.fetchVenues(this.programId);
    }
    fetchVenues(programId: number): void {
      this.ticketLayoutService.getProgramVenuesByProgramId(programId).subscribe({
        next: (data: VenueResponse[]) => {
          this.venues = data;
          // this.venues.forEach(venue => {
          //   // Initialize with false and then update with actual status
          //   this.venueSyncStatus[venue.id] = false;
          //   this.getVenueSyncStatus(venue.id);
          // });
        },
        error: (error: { error?: { title?: string } }) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to fetch venues'
          });
        }
      });
    }

    getVenueSyncStatus(venueId: number): void {
      this.venueManagementService.getVenueSyncStatus(this.programId, venueId).subscribe({
        next: (response: VenueSyncStatusResponse) => {
          this.venueSyncStatus[venueId] = response.NeedsSync;
        },
        error: (error: { error?: { title?: string } }) => {
          this.venueSyncStatus[venueId] = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: error?.error?.title || 'Failed to get venue sync status'
          });
        },
      });
    }

    ConfigureVenueDetails(venueId: number) {
      this.router.navigate(['/program-management/programVenueDetails'], { queryParams: { programId: this.programId, venueId } });
    }
    SyncVenueDetails(venueId: number): void {
      this.programVenueDetailsService.getGalleryData(this.programId, venueId).subscribe({
        next: (res: { body: VenueResponse[] }) => {
          this.venueDetailsResponse = res.body;
          if (this.venueDetailsResponse.length === 0) {
            if (this.programId && venueId) {
              this.programVenueDetailsService.generateProgramVenuesDetails(this.programId, venueId).subscribe({
                next: (response: VenueResponse[]) => {
                  this.venueDetailsResponse = response;
                  this.router.navigate(['/program-management/programVenueDetails'], {
                    queryParams: { programId: this.programId, venueId }
                  });
                  this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Program venue details generated successfully.',
                  });
                },
                error: (error: { error?: { title?: string } }) => {
                  this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: error?.error?.title || 'Failed to generate program venue details.',
                  });
                }
              });
            } else {
              this.messageService.add({
                severity: 'warn',
                summary: 'Missing Data',
                detail: 'Program ID or Venue ID is missing.',
              });
            }
          }
          else {
            this.router.navigate(['/program-management/programVenueDetails'], { queryParams: { programId: this.programId, venueId } });
          }
        },
        error: (err: any) => {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title });
        },
      });

    }
}
