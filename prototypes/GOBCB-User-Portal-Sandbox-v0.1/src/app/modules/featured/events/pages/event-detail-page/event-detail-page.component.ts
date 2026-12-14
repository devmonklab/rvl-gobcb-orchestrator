import { Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { EventApiService } from '../../../../core/services/api/event-api.service';
import { EventDetails } from '../../models/home-event';
import { Subscription } from 'rxjs';

@Component({
  selector: 'app-event-detail-page',
  templateUrl: './event-detail-page.component.html',
  styleUrls: ['./event-detail-page.component.scss'],
  standalone: false,
})
export class EventDetailPageComponent {
  eventId: string | null = null;
  event: EventDetails = null;
  private eventsSubscription: Subscription | undefined;

  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly eventApiService: EventApiService = inject(EventApiService);

  ngOnInit() {
    this.eventId = this.route.snapshot.paramMap.get('id');
    this.eventsSubscription = this.eventApiService
      .getEventById(this.eventId)
      .subscribe((event) => (this.event = event));

    // this.event = {
    //   id: this.eventId,
    //   title:
    //     'Comilla Victorians vs Khulna Tigers | BPL T20 Cricket Match | Round of 16',
    //   date: 'Sat 20 Jan, 2025 10:30 PM',
    //   duration: '3 Hours (Approx.)',
    //   location: 'Dhaka, Shere Bangla National Cricket Stadium',
    //   price: 3495,
    //   city: 'Dhaka',
    //   image: 'assets/icons/event-detailsbanner-2.png',
    //   eventType: 'Cricket Match',
    //   segments: [
    //     {
    //       image: 'assets/icons/event-details-segment1-banner.png',
    //       title:
    //         'Oraimo SpaceBuds Z Presents Magical Night 2.0 Powered By BrainStation 23 Europe',
    //       type: 'Concert',
    //       startTime: '4:30 PM',
    //       endTime: '10:30 PM',
    //       duration: '4 Hours',
    //     },
    //     {
    //       image: 'assets/icons/event-details-segment2-banner.png',
    //       title: 'Comilla Victorians vs Khulna Tigers',
    //       type: 'Sports',
    //       startTime: '4:30 PM',
    //       endTime: '10:30 PM',
    //       duration: '4 Hours',
    //     },
    //   ],
    // };
  }

  ngOnDestroy() {
    if (this.eventsSubscription) {
      this.eventsSubscription.unsubscribe();
    }
  }
}
