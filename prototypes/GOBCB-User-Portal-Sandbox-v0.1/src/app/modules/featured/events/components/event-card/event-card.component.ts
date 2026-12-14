import { Component, Input, inject } from '@angular/core';
import { EventTypeEnum } from '@modules/core/enums/Enums';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-event-card',
  templateUrl: './event-card.component.html',
  styleUrls: ['./event-card.component.scss'],
  standalone: false,
})
export class EventCardComponent {
  @Input() event: any;
  EventType = EventTypeEnum;
  private languageService = inject(LanguageService);

  get currentLang(): string {
    return this.languageService.getCurrentLanguage();
  }

  availabilityStyles: any = {
    'Available now': {
      bgColorClass: 'bg-[#DAEEFF]',
      textColorClass: 'text-[#1B4DB2]',
      iconSrc: 'assets/icons/available-now-logo.svg',
    },
    'Limited availability': {
      bgColorClass: 'bg-[#FFF59D]',
      textColorClass: 'text-[#F57C00]',
      iconSrc: 'assets/icons/limited-available-logo.svg',
    },
    'Sold out': {
      bgColorClass: 'bg-[#FFC0C0]',
      textColorClass: 'text-[#D32F2F]',
      iconSrc: 'assets/icons/sold-out-logo.svg',
    },
    // Add more statuses here
  };

  getAvailabilityClass(event: any): string {
    return (
      this.availabilityStyles[event.availability]?.bgColorClass || 'bg-default'
    );
  }

  getTextColorClass(event: any): string {
    return (
      this.availabilityStyles[event.availability]?.textColorClass ||
      'text-default'
    );
  }

  getIconSrc(event: any): string {
    return (
      this.availabilityStyles[event.availability]?.iconSrc ||
      'assets/icons/default-logo.svg'
    );
  }

  ngOnDestroy() {}
}
