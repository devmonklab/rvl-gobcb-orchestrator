import { Component, Input, OnInit, inject } from '@angular/core';
import {
  AvailableTicketTypeEnum,
  EventTypeEnum,
} from '@modules/core/enums/Enums';
import { HomeEvent } from '../../models/home-event';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-event-card-homepage',
  templateUrl: './event-card-homepage.component.html',
  styleUrls: ['./event-card-homepage.component.scss'],
  standalone: false,
})
export class EventCardHomepageComponent {
  @Input() event!: HomeEvent;
  availableTicketType = AvailableTicketTypeEnum;
  eventType = EventTypeEnum;
  private languageService = inject(LanguageService);

  get currentLang(): string {
    return this.languageService.getCurrentLanguage();
  }

  getRoundedPrice(): number{
    return Math.round(this.event.minimumPrice);
  }
  
  ngOnDestroy() {}
}
