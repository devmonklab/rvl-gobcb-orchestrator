import { Component } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-event-details',
  standalone: false,
  templateUrl: './event-details.component.html',
  styleUrl: './event-details.component.scss'
})

export class EventDetailsComponent {
  eventId: any;
  eventData: any;
  activeTabIndex: number = 0;

  constructor(
    private readonly activatedRoute: ActivatedRoute,
  ) {
    this.activatedRoute.queryParams.subscribe(params => {
      const tab = +params['tab'];
      if (!isNaN(tab)) {
        this.activeTabIndex = tab;
      }
    });
  }

  ngOnInit() {
    this.eventId = this.activatedRoute?.snapshot?.params['id'];
  }

  loadData(data: any) {
    this.eventData = data;
  }
}
