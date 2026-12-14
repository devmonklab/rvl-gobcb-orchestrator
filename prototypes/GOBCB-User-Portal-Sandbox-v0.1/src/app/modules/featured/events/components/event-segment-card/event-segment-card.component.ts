import { Component, Input, OnInit } from '@angular/core';
import { EventSegment } from '../../models/home-event';

@Component({
  selector: 'app-event-segment-card',
  templateUrl: './event-segment-card.component.html',
  styleUrls: ['./event-segment-card.component.scss'],
  standalone: false,
})
export class EventSegmentCardComponent {
  @Input() segment!: EventSegment;

  duration: string;

  ngOnInit() {
    this.calculateDuration();
  }

  calculateDuration() {
    const start = new Date(this.segment.startDateTime);
    const end = new Date(this.segment.endDateTime);
    const durationInMilliseconds = end.getTime() - start.getTime();

    const minutes = Math.floor(durationInMilliseconds / (1000 * 60));
    this.duration = `${minutes} minutes`;
  }

  ngOnDestroy() {}
}
