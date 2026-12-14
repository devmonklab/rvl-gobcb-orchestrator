import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { EventDetails } from '@modules/featured/events/models/home-event';
import { BookedTickets, Ticket, TicketHolderInfo } from '../../models/booked-tickets';
import { UserData, UserProfile } from '@modules/core/models/user-profile';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { RequestTicketsModalComponent } from '../request-tickets-modal/request-tickets-modal.component';
import { MatDialog } from '@angular/material/dialog';
import { TicketGenerationModalComponent } from '../ticket-generation-modal/ticket-generation-modal.component';
import { BookingStatus } from '@modules/core/enums/Enums';
import { InProgressTicketModalComponent } from '../in-progress-ticket-modal/in-progress-ticket-modal.component';
import { AnalyticsService } from '@modules/shared/services/analytics.service';

@Component({
  selector: 'app-ticket-preview',
  templateUrl: './ticket-preview.component.html',
  styleUrls: ['./ticket-preview.component.scss'],
  standalone: false,
})
export class TicketPreviewComponent implements OnInit {

  @Input() ticketAvailable: boolean = true; //check
  @Input() bookedTickets: BookedTickets;
  @Output() bookedTicketsUpdate = new EventEmitter<BookedTickets>();

  isReadyRequestModalOpen: boolean = false;
  isTicketGenerationModalOpen: boolean = false;
  error: string = '';

  bookingId: string = '';
  event: EventDetails;
  userProfile: UserProfile;
  loading: boolean = false;
  bookingStatus = BookingStatus;
  refreshInterval: any;
  ticketAvailabilityStart: boolean = false;


  syncLoading: boolean = false;
  currentUserData: UserData | null = null;

  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly dialog: MatDialog = inject(MatDialog);
  private readonly analytics: AnalyticsService = inject(AnalyticsService);
  private readonly identityStore: IdentityStoreService = inject(IdentityStoreService);

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      this.bookingId = params.get('id');
    });

    this.identityStore.getUserProfile().subscribe((profile) => {
      if (profile?.user_data) {
        this.currentUserData = profile.user_data;
      }
    });

    this.refreshInterval = setInterval(() => {

      if (this.bookedTickets?.status === this.bookingStatus.Paid && this.ticketAvailabilityStart === false) {
        const ticketAvailabilityStartDateTime = new Date(this.bookedTickets.eventDetails.ticketAvailabilityStartDateTime);
        const now = Date.now();
        if (ticketAvailabilityStartDateTime.getTime() <= now) {
          this.ticketAvailabilityStart = true;
        } 
      }

      if (this.bookedTickets?.status === this.bookingStatus.Requested) {
        this.bookingApiService.checkGeneratedStatus(this.bookingId).subscribe(
          generated => {
            if (generated) {
              this.bookingApiService.getBookedTicketsById(this.bookingId).subscribe(
                bookedTickets => {
                  this.bookedTickets = bookedTickets;
                  this.bookedTicketsUpdate.emit(bookedTickets);
                  this.cdr.detectChanges();
                }
              )
            }
          }
        )
      }
    }, 30000);
  }

  ngAfterViewInit(): void {
    if (this.bookedTickets?.status === this.bookingStatus.Paid && this.ticketAvailabilityStart === false) {
      const ticketAvailabilityStartDateTime = new Date(this.bookedTickets.eventDetails.ticketAvailabilityStartDateTime);
      const now = Date.now();
      if (ticketAvailabilityStartDateTime.getTime() <= now) {
        this.ticketAvailabilityStart = true;
        this.cdr.detectChanges();
      }
    }
  }

  areTicketsMissingDetails(ticketHolderInfo?: TicketHolderInfo): boolean {
    if (ticketHolderInfo) {
      const ticketIndex = this.bookedTickets.tickets.findIndex(
        (ticket) => ticket.id === ticketHolderInfo.id
      );

      if (ticketIndex !== -1) {
        this.bookedTickets.tickets[ticketIndex] = {
          ...this.bookedTickets.tickets[ticketIndex],
          ticketHolderName: ticketHolderInfo.ticketHolderName,
          ticketHolderIdentification: ticketHolderInfo.ticketHolderIdentification
        };
      }
    }

    return this.bookedTickets.tickets.some(
      (ticket) => !ticket.ticketHolderName || !ticket.ticketHolderIdentification
    );
  }

  onRequestSubmit() {
    if(this.ticketAvailabilityStart) {
      this.openRequestTicketsModal(this.bookingId);
    }
  }

  onInProgressSubmit() {

    const dialogRef = this.dialog.open(InProgressTicketModalComponent, {
      width: '420px',
      panelClass: 'in-progress-modal',
      disableClose: false,
    });


  }

  onDownloadAllSubmit() {
    this.bookedTickets?.tickets.forEach(ticket => {
      this.bookingApiService.downloadTicketByTicketNumber(ticket.ticketNumber).subscribe(blob => {
        const url = window.URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = `${ticket.ticketNumber}.pdf`;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        window.URL.revokeObjectURL(url);
      });
    });
  }

  confirmRequest() {
    this.closeReadyRequestModal();
    this.isTicketGenerationModalOpen = true;
  }

  onDownload() { }

  downloadAllTickets() {
    const eventName = this.bookedTickets?.eventDetails?.eventName || 'event';
    const sanitizedEventName = eventName.replace(/[^a-z0-9]/gi, '-');
  
    this.bookingApiService.downloadAllTicketsByBookingId(this.bookingId).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${sanitizedEventName}_all_tickets_.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    });
    
  }

  closeReadyRequestModal() {
    this.isReadyRequestModalOpen = false;
  }

  closeTicketGeneratiionModal() {
    this.isTicketGenerationModalOpen = false;
  }

  removedays(days: number, date: string): Date {
    const dateObject = new Date(date);

    if (isNaN(dateObject.getTime())) {
      throw new Error('Invalid date format.');
    }

    dateObject.setDate(dateObject.getDate() - days);
    return dateObject;
  }

  openRequestTicketsModal(bookingId: string): void {
    const dialogRef = this.dialog.open(RequestTicketsModalComponent, {
      width: '420px',
      panelClass: 'request-tickets-modal',
      disableClose: false,
      data: { bookingId: bookingId },
    });
    dialogRef.afterClosed().subscribe((result) => {
      if (result.result == true) {
        this.ticketAvailabilityStart = false
        this.bookingApiService.requestTicketsById(bookingId).subscribe({
          next: (result) => {

            const secondDialogRef = this.dialog.open(TicketGenerationModalComponent, {
              width: '420px',
              panelClass: 'ticket-generation-modal',
              disableClose: false,

            });

            const resultTicketsMap = new Map<number, Ticket>();
            result.tickets.forEach(ticket => {
              resultTicketsMap.set(ticket.id, ticket);
            });

            this.bookedTickets.tickets.forEach(ticket => {
              const resultTicket = resultTicketsMap.get(ticket.id);
              if (resultTicket) {
                ticket.status = resultTicket.status;
              }
            });

            this.bookedTickets.status = result.status;

            this.bookedTicketsUpdate.emit(this.bookedTickets);

            this.cdr.detectChanges();
          },
          error: (err) => {
            this.analytics.logError(err?.error?.title);
            this.ticketAvailabilityStart = true
            this.error = 'unexpected_error_occurred'
            setTimeout(() => {
              this.loading = false;
            }, 2000);
          },
        });
      }
    });
  }

  areAllTicketsSynced(): boolean {
    return this.bookedTickets?.tickets?.every(
      (ticket: any) => ticket.oneIdSync === true
    ) ?? false;
  }

  isOneIdUser(): boolean {
    return this.currentUserData?.sso_provider === 'oneid';
  }

  syncWithOneId(): void {
    if (!this.bookingId || this.loading) return;
    this.loading = true;
    this.bookingApiService.syncOrderToOneId(this.bookingId).subscribe({
      next: () => {
        this.loading = false;
        // Refresh booked tickets
        this.bookingApiService.getBookedTicketsById(this.bookingId).subscribe(
          (bookedTickets) => {
            this.bookedTickets = bookedTickets;
            this.bookedTicketsUpdate.emit(bookedTickets);
            this.cdr.detectChanges();
          }
        );
      },
      error: (err) => {
        this.loading = false;
        this.analytics.logError(err?.error?.title);
      },
    });
  }

  ngOnDestroy() { }
}
