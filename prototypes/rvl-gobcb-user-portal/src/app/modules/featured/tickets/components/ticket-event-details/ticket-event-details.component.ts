import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { BookedTickets } from '../../models/booked-tickets';
//import { GalleryInfo } from '../tickekt-preview-details/ticket-preview-details.component';

@Component({
  selector: 'app-ticket-event-details',
  templateUrl: './ticket-event-details.component.html',
  styleUrls: ['./ticket-event-details.component.scss'],
  standalone: false,
  changeDetection: ChangeDetectionStrategy.Default
})
export class TicketEventDetailsComponent {
  @Input() bookedTickets: BookedTickets;
  duration: string;

  ngOnInit() {
    this.calculateDuration();
  }

  calculateDuration() {
    const start = new Date(this.bookedTickets.eventDetails.eventStartDateTime);
    const end = new Date(this.bookedTickets.eventDetails.eventEndDateTime);
    const durationInMilliseconds = end.getTime() - start.getTime();

    const minutes = Math.floor(durationInMilliseconds / (1000 * 60));
    this.duration = `${minutes} minutes`;
  }

  calculateSegmentDuration(startTime: string, endTime: string) {
    const start = new Date(startTime);
    const end = new Date(endTime);
    const durationInMilliseconds = end.getTime() - start.getTime();

    const minutes = Math.floor(durationInMilliseconds / (1000 * 60));
    this.duration = `${minutes} minutes`;
    return this.duration;
  }

  ngOnDestroy() {}
}
