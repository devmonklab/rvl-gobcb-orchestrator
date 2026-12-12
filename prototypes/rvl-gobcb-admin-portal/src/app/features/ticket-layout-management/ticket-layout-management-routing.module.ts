import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';
import { TicketLayoutListComponent } from './pages/ticket-layout-list/ticket-layout-list.component';
import { TicketLayoutCreateComponent } from './pages/ticket-layout-create/ticket-layout-create.component';
import { TicketLayoutDetailsComponent } from './pages/ticket-layout-details/ticket-layout-details.component';
import { ProgramWiseTicketLayoutComponent } from './pages/program-wise-ticket-layout/program-wise-ticket-layout.component';



@NgModule({
  declarations: [],
  imports: [RouterModule.forChild([
      { path: '', component: ProgramWiseTicketLayoutComponent, canActivate: [AuthGuard] },
      { path: 'list', component: TicketLayoutListComponent, canActivate: [AuthGuard] },
      { path: 'create', component: TicketLayoutCreateComponent, canActivate: [AuthGuard]},
      { path: 'details/:id', component: TicketLayoutDetailsComponent }
  ])],
exports: [RouterModule]
})
export class TicketLayoutManagementRoutingModule { }
