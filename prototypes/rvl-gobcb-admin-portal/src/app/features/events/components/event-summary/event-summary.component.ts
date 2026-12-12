import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-event-summary',
  standalone: false,
  templateUrl: './event-summary.component.html',
  styleUrl: './event-summary.component.scss'
})
export class EventSummaryComponent {
  @Input() eventDetails: any;


}
