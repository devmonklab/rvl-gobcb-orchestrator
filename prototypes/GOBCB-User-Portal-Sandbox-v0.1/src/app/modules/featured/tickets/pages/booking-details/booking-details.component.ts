import { ChangeDetectorRef, Component, inject, Input } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { EventDetails } from '@modules/featured/events/models/home-event';
import { BookedTickets } from '../../models/booked-tickets';

@Component({
  selector: 'app-booking-details',
  templateUrl: './booking-details.component.html',
  styleUrls: ['./booking-details.component.scss'],
  standalone: false,
})
export class BookingDetailsComponent {
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  ticketId: string;
  bookingId: string;
  event: EventDetails;
  visible: boolean = false;
  viewMode: 'ticket' | 'invoice' = 'ticket';

  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  @Input() bookedTickets: BookedTickets;

  ngOnInit() {
    this.route.paramMap.subscribe((params) => {
      this.bookingId = params.get('id');
      if (this.bookingId) {
        this.bookingApiService
          .getBookedTicketsById(this.bookingId)
          .subscribe((res) => {
            this.visible = true
            this.bookedTickets = res;
          });
      }
      if (this.route.snapshot.url[0].path === 'payment-invoice') {
        this.viewMode = 'invoice';
      } else {
        this.viewMode = 'ticket';
      }
    });
  }

  bookedTicketsHandler(bookedTickets: BookedTickets) {
    this.bookedTickets.status = bookedTickets.status;
    this.cdr.detectChanges();
  }

  ngOnDestroy() {}
}
