import { NgModule } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { EventRoutingModule } from './event-routing.module';
import { EventListComponent } from './pages/event-list/event-list.component';
import { EventCreateComponent } from './pages/event-create/event-create.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { GalleryUpdateComponent } from './components/gallery-update/gallery-update.component';
import { EventDetailsComponent } from './pages/event-details/event-details.component';
import { TagModule } from 'primeng/tag';
import { DateFormatPipe } from '../../shared/pipes/date-format.pipe';
import { EventSummaryComponent } from './components/event-summary/event-summary.component';
import { EventTicketComponent } from './pages/event-ticket/event-ticket.component';
import { GenerateTicketComponent } from './components/generate-ticket/generate-ticket.component';
import { GalleryReservationComponent } from './components/gallery-reservation/gallery-reservation.component';
import { EventTicketCheckerGateComponent } from './components/event-ticket-checker-gate/event-ticket-checker-gate.component';
import { RaffleDrawComponent } from './components/raffle-draw/raffle-draw.component';
import { EventSettingsComponent } from "./components/event-settings/event-settings.component";
import { EventActivityLogComponent } from "./components/event-activity-log/event-activity-log.component";

@NgModule({
  declarations: [
    EventListComponent,
    EventCreateComponent,
    GalleryUpdateComponent,
    EventDetailsComponent,
    EventSummaryComponent,
    EventTicketComponent,
    GenerateTicketComponent,
    GalleryReservationComponent,
    RaffleDrawComponent,
    EventSettingsComponent,
    EventActivityLogComponent
  ],
  imports: [CommonModule, UIComponentModule, EventRoutingModule, TagModule, DateFormatPipe, EventTicketCheckerGateComponent],
  providers: [DatePipe],
})
export class EventsModule { }
