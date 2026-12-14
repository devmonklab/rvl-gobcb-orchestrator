import { CUSTOM_ELEMENTS_SCHEMA, NgModule } from '@angular/core';
import { SharedModule } from '@modules/shared/shared.module';
import { EventRoutingModule } from './event-routing.module';
import { EventDetailPageComponent } from './pages/event-detail-page/event-detail-page.component';
import { EventSegmentsComponent } from './components/event-segments/event-segments.component';
import { EventOverviewComponent } from './components/event-overview/event-overview.component';
import { EventSegmentCardComponent } from './components/event-segment-card/event-segment-card.component';
import { HomeEventListComponent } from './components/home-event-list/home-event-list.component';
import { AllEventListComponent } from './pages/all-event-list-page/all-event-list-page.component';
import { EventCardComponent } from './components/event-card/event-card.component';
import { PrimaryBannerSectionComponent } from './components/primary-banner-section/primary-banner-section.component';
import { HomeEventsPageComponent } from './pages/home-events-page/home-events-page.component';
import { ContactMapComponent } from './components/contact-map/contact-map.component';
import { ContactFormComponent } from './components/contact-form/contact-form.component';
import { ContactComponent } from './pages/contact/contact.component';
import { EventCardHomepageComponent } from './components/event-card-homepage/event-card-homepage.component';
import { GalleryComponent } from './pages/gallery/gallery.component';
import { MessageSentComponent } from './pages/message-sent/message-sent.component';
import { SecureTicketModalComponent } from './components/secure-ticket-modal/secure-ticket-modal.component';
import { FaqComponent } from './pages/faq/faq.component';
import { AntiRacismCodeComponent } from './pages/anti-racism-code/anti-racism-code.component';
import { AntiDiscriminationPolicyComponent } from './pages/anti-discrimination-policy/anti-discrimination-policy.component';
import { FilterEventsComponent } from './pages/filter-events/filter-events.component';
import { TicketPricingComponent } from './pages/ticket-pricing/ticket-pricing.component';

@NgModule({
  declarations: [
    HomeEventsPageComponent,
    PrimaryBannerSectionComponent,
    HomeEventListComponent,
    AllEventListComponent,
    EventCardComponent,
    EventDetailPageComponent,
    EventSegmentsComponent,
    EventOverviewComponent,
    EventSegmentCardComponent,
    ContactComponent,
    ContactFormComponent,
    ContactMapComponent,
    EventCardHomepageComponent,
    GalleryComponent,
    MessageSentComponent,
    SecureTicketModalComponent,
    FaqComponent,
    AntiRacismCodeComponent,
    AntiDiscriminationPolicyComponent,
    FilterEventsComponent,
    TicketPricingComponent
  ],
  imports: [SharedModule, EventRoutingModule],
  exports: [],
  providers: [],
  schemas: [CUSTOM_ELEMENTS_SCHEMA],
})
export class EventModule {}
