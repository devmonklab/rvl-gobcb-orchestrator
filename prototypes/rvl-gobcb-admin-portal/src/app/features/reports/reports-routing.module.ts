import { NgModule } from '@angular/core';
import { AuthGuard } from '../../core/guard/auth.guard';
import { TicketCheckerReportComponent } from './pages/ticket-checker-report/ticket-checker-report.component';
import { RouterModule } from '@angular/router';
import { EventWiseSalesComponent } from './pages/sales-report/event-wise-sales/event-wise-sales.component';
import { SummarySalesComponent } from './pages/sales-report/summary/summary.component';
import { EventRevenueComponent } from './pages/revenue-report/revenue-by-event/event-revenue.component';
import { RevenueSummaryComponent } from './pages/revenue-report/revenue-summary/revenue-summary.component';
import { BillingDiscrepancyComponent } from './pages/billing-discrepancy/billing-discrepancy.component';
import { TicketDuplicationComponent } from './pages/ticket-duplication/ticket-duplication.component';
import { DayWiseRevenueComponent } from './pages/revenue-report/day-wise-revenue/day-wise-revenue.component';
import { BookingOrdersComponent } from './pages/booking-orders/booking-orders.component';

@NgModule({
  declarations: [],
  imports: [RouterModule.forChild([
    { path: 'checker', component: TicketCheckerReportComponent, canActivate: [AuthGuard] },
    { path: 'booking-orders', component: BookingOrdersComponent, canActivate: [AuthGuard] },
    { path: 'event-wise-sales', component: EventWiseSalesComponent, canActivate: [AuthGuard] },
    { path: 'summary-sales', component: SummarySalesComponent, canActivate: [AuthGuard] },
    { path: 'day-wise-revenue', component: DayWiseRevenueComponent, canActivate: [AuthGuard] },
    { path: 'event-wise-revenue', component: EventRevenueComponent, canActivate: [AuthGuard] },
    { path: 'summary-revenue', component: RevenueSummaryComponent, canActivate: [AuthGuard] },
    { path: 'payment-discrepancy', component: BillingDiscrepancyComponent, canActivate: [AuthGuard] },
    { path: 'ticket-duplicate', component: TicketDuplicationComponent, canActivate: [AuthGuard] }
  ])],
  exports: [RouterModule]
})
export class ReportsRoutingModule { }
