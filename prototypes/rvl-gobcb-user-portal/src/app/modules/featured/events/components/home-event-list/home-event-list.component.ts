import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  inject,
  Input,
} from '@angular/core';
import { provideNativeDateAdapter } from '@angular/material/core';
import { Router } from '@angular/router';
import { HomeEvent } from '../../models/home-event';
import { Subscription } from 'rxjs';
import { environment } from 'environments/environment';
import { LanguageService } from '@modules/shared/services/language.service';
import { EventStoreService } from '@modules/core/modules/events/store/event-store.service';

@Component({
  selector: 'app-home-event-list',
  templateUrl: './home-event-list.component.html',
  styleUrls: ['./home-event-list.component.scss'],
  providers: [provideNativeDateAdapter()],
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: false,
})
export class HomeEventListComponent {
  @Input() eventImages: string[] = [];
  private eventsSubscription: Subscription | undefined;
  events!: HomeEvent[];
  private readonly router: Router = inject(Router);
  private readonly eventStoreService: EventStoreService = inject(EventStoreService);
  private readonly cdr: ChangeDetectorRef = inject(ChangeDetectorRef);
  private readonly languageService = inject(LanguageService);
  eventImage: string = environment.homePageSettings.eventContentImage;
  eventsFirst: HomeEvent[];
  eventsLast: HomeEvent[];

  ngOnInit(): void {
    // Load home events from store
    this.eventStoreService.loadHomeEvents(environment.homePageSettings.homeTotalEvents);

    // Subscribe to home events from store
    this.eventsSubscription = this.eventStoreService
      .getHomeEvents()
      .subscribe((events) => {
        // Check if events is null or empty
        if (!events || events.length === 0) {
          this.events = [];
          this.eventsFirst = [];
          this.eventsLast = [];
          this.cdr.detectChanges();
          return;
        }

        this.events = events;

        const fourImage = environment.homePageSettings.fourImage;

        // Ensure that `fourImage` is a valid number and the events array length is adequate
        if (this.events.length < fourImage) {
          // If events are less than `fourImage`, assign all to `eventsFirst`, and leave `eventsLast` empty
          this.eventsFirst = this.events.slice(0, this.events.length); // All events to the first part
          this.eventsLast = [];
        } else if (this.events.length > fourImage) {
          // If events are greater than `fourImage`, slice as usual
          this.eventsFirst = this.events.slice(0, fourImage);
          this.eventsLast = this.events.slice(fourImage, this.events.length);
        } else {
          // If events length is exactly equal to `fourImage`
          this.eventsFirst = this.events.slice(0, fourImage);
          this.eventsLast = [];
        }

        this.cdr.detectChanges();
      });
  }

  goToAllEvents() {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'events']);
  }

  goToPricing() {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'ticket-pricing']);
  }

  ngOnDestroy() {
    if (this.eventsSubscription) {
      this.eventsSubscription.unsubscribe();
    }
  }
}
