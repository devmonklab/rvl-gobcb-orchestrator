import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { EventListComponent } from './pages/event-list/event-list.component';
import { EventCreateComponent } from './pages/event-create/event-create.component';
import { AuthGuard } from '../../core/guard/auth.guard';
import { EventDetailsComponent } from './pages/event-details/event-details.component';
import { EventTicketComponent } from './pages/event-ticket/event-ticket.component';
import { GenerateTicketComponent } from './components/generate-ticket/generate-ticket.component';

@NgModule({
    imports: [RouterModule.forChild([
        { path: '', component: EventListComponent, canActivate: [AuthGuard] },
        { path: 'create', component: EventCreateComponent, canActivate: [AuthGuard] },
        { path: 'edit/:id', component: EventCreateComponent, canActivate: [AuthGuard] },
        { path: 'event-details/:id', component: EventDetailsComponent, canActivate: [AuthGuard] },
        { path: 'event-ticket', component: EventTicketComponent, canActivate: [AuthGuard] },
        { path: 'generate-ticket/:id', component: GenerateTicketComponent, canActivate: [AuthGuard] },
    ])],
    exports: [RouterModule]
})

export class EventRoutingModule { }
