import { ChangeDetectorRef, Component } from '@angular/core';
import {ActivatedRoute, Router} from '@angular/router';
import {ConfirmationService, MenuItem, MessageService} from 'primeng/api';
import {QueryModel} from '../../../../shared/models/query.model';
import {TicketLayoutService} from '../../services/ticket-layout.service';

@Component({
  selector: 'app-ticket-configuration',
  standalone: false,
  templateUrl: './ticket-configuration.component.html',
  styleUrl: './ticket-configuration.component.scss'
})
export class TicketConfigurationComponent {
  ticketLayouts: any[] = [];
    queryModel: QueryModel = new QueryModel(0, 10);
    totalSize: number = 0;
    checked: boolean = true;
    currentLayout:any;
    items: MenuItem[]=[];
    programId: number = 0;
    venueId: number = 0;

    constructor(
      private readonly ticketLayoutService: TicketLayoutService,
      private readonly router: Router,
      private readonly cdr: ChangeDetectorRef,
      private readonly messageService: MessageService,
      private readonly confirmationService: ConfirmationService,
      private route: ActivatedRoute
    ) {}

    ngOnInit(): void {
      this.route.queryParams.subscribe(params => {
        this.programId = +params['programId'];
        this.venueId = +params['venueId'];
        if (this.programId && this.venueId) {
          this.fetchTicketLayouts(this.programId, this.venueId);
        } else {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Program ID or Venue ID is missing. Please select a program and venue.'
          });
          console.error('Program ID or Venue ID is missing.');
        }
      });
    }


    fetchTicketLayouts(programId: number, venueId: number): void {
      this.ticketLayoutService.getTicketLayoutByVenue(programId, venueId).subscribe({
        next: (response) => {
          if (response) {
            this.ticketLayouts = response;
            this.totalSize = response.length;
            this.cdr.detectChanges();
          } else {
            console.error('Unexpected response structure:', response);
          }
        },
        error: (error) => {
          console.error('Error fetching ticket layouts:', error);
        }
      });
    }

    getMenuItems(layout:any) {
      if (!layout || !layout.id) {
        this.messageService.add({
          severity:'error',
          summary:'ID Missing',
          detail:'Layout Id undefined'
        })
        return;
      }
      this.items= [
        {
          label: 'Update',
          icon: 'pi pi-refresh',
          command: () => this.updateLayout(layout.id)
        },
        {
          label: 'Delete',
          icon: 'pi pi-trash',
          command: () => this.deleteLayout(layout.id)
        },
        {
          label: 'Duplicate',
          icon: 'pi pi-copy',
          command: () => this.duplicateLayout(layout.id)
        }
      ];
    }

    viewLayoutDetails(layoutId: number): void {
      this.router.navigate(['/program-management/layoutDetails', layoutId]);
    }

    setCurrentLayout(layout: any): void {
      this.currentLayout = layout;
    }

    updateLayout(layoutId: number): void {
      this.router.navigate(['/program-management/layoutDetails', layoutId]);
    }

    deleteLayout(layoutId: number): void {
      this.confirmationService.confirm({
        message: 'Are you sure you want to delete this ticket layout?',
        header: 'Delete Confirmation',
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: "p-button-danger p-button-text",
        rejectButtonStyleClass: "p-button-text",
        acceptIcon: "none",
        rejectIcon: "none",
        accept: () => {
          this.ticketLayoutService.deleteTicketLayout(layoutId).subscribe({
            next: () => {
              this.messageService.add({
                severity: 'success',
                summary: 'Deleted',
                detail: 'Ticket layout deleted successfully.'
              });
              this.fetchTicketLayouts(this.programId, this.venueId);
            },
            error: (error) => {
              console.error('Error deleting ticket layout:', error);
              this.messageService.add({
                severity: 'error',
                summary: 'Deletion Failed',
                detail: error?.error?.title ||'Failed to delete ticket layout.'
              });
            }
          });
        },
        reject: () => {}
      });
    }

    duplicateLayout(layout: any): void {
      this.confirmationService.confirm({
        message: 'Are you sure you want to duplicate this ticket layout?',
        header: 'Duplicate Confirmation',
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: "p-button-text",
        rejectButtonStyleClass: "p-button-text",
        acceptIcon: "none",
        rejectIcon: "none",
        accept: () => {
          this.ticketLayoutService.duplicateTicketLayout(layout).subscribe({
            next: (response) => {
              this.messageService.add({
                severity: 'success',
                summary: 'Duplicated',
                detail: 'Ticket layout duplicated successfully.'
              });
              this.fetchTicketLayouts(this.programId, this.venueId);
            },
            error: (error) => {
              console.error('Error duplicating ticket layout:', error);
              this.messageService.add({
                severity: 'error',
                summary: 'Duplication Failed',
                detail: error?.error?.title || 'Failed to duplicate ticket layout.'
              });
            }
          });
        },
        reject: () => {
        }
      });
    }

    togglePublish(layout: any): void {
      const intendedAction = layout.isPublished ? 'unpublish' : 'publish';
      const confirmMessage = `Are you sure you want to ${intendedAction} this ticket layout?`;
      const confirmHeader = `${intendedAction.charAt(0).toUpperCase() + intendedAction.slice(1)} Confirmation`;

      this.confirmationService.confirm({
        message: confirmMessage,
        header: confirmHeader,
        icon: 'pi pi-info-circle',
        acceptButtonStyleClass: "p-button-text",
        rejectButtonStyleClass: "p-button-text",
        acceptIcon: "none",
        rejectIcon: "none",
        accept: () => {
          const serviceCall = layout.isPublished ? this.ticketLayoutService.unpublishTicketLayout(layout.id) : this.ticketLayoutService.publishTicketLayout(layout.id);

          serviceCall.subscribe({
            next: () => {
              layout.isPublished = !layout.isPublished;
              this.fetchTicketLayouts(this.programId, this.venueId);
              this.messageService.add({
                severity: 'success',
                summary: `${intendedAction}ed`,
                detail: `Ticket layout ${intendedAction}ed successfully.`
              });
            },
            error: (error) => {
              console.error(`Error ${intendedAction}ing ticket layout:`, error);
              this.messageService.add({
                severity: 'error',
                summary: `${intendedAction.charAt(0).toUpperCase() + intendedAction.slice(1)} Failed`,
                detail: error?.error?.title || `Failed to ${intendedAction} ticket layout.`
              });
              this.fetchTicketLayouts(this.programId, this.venueId);
            }
          });
        },
        reject: () => {
          this.fetchTicketLayouts(this.programId, this.venueId);
        }
      });
    }
    viewCreatePage() {
      this.router.navigate(['/program-management/layoutCreate'], { queryParams: { programId: this.programId, venueId: this.venueId } });
    }
}
