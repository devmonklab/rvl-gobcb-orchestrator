import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TicketCheckerComponent } from './pages/ticket-checker/ticket-checker.component';
import { RouterModule } from '@angular/router';
import { AuthGuard } from '../../core/guard/auth.guard';



@NgModule({
  declarations: [],
  imports: [
    CommonModule,
    RouterModule.forChild([
    { path: '', component: TicketCheckerComponent, canActivate: [AuthGuard] }
  ])]
})
export class TicketCheckerRoutingModule { }
