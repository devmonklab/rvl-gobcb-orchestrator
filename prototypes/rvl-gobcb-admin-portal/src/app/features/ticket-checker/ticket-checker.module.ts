import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { TicketCheckerComponent } from './pages/ticket-checker/ticket-checker.component';
import { TicketCheckerRoutingModule } from './ticket-checker-routing.module';
import { EventAssignGateComponent } from './components/event-assign-gate/event-assign-gate.component';

@NgModule({
  declarations: [TicketCheckerComponent],
  imports: [CommonModule, UIComponentModule, TicketCheckerRoutingModule, EventAssignGateComponent],
})
export class TicketCheckerModule {}
