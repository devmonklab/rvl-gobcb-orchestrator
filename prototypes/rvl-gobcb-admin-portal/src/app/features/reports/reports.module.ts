import { NgModule } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { TicketCheckerReportComponent } from './pages/ticket-checker-report/ticket-checker-report.component';
import { UIComponentModule } from '../../shared/uicomponent/uicomponent.module';
import { ReportsRoutingModule } from './reports-routing.module';
import { EventWiseSalesComponent } from './pages/sales-report/event-wise-sales/event-wise-sales.component';
import { SummarySalesComponent } from './pages/sales-report/summary/summary.component';
import { EventRevenueComponent } from './pages/revenue-report/revenue-by-event/event-revenue.component';
import { RevenueSummaryComponent } from './pages/revenue-report/revenue-summary/revenue-summary.component';
import { BillingDiscrepancyComponent } from './pages/billing-discrepancy/billing-discrepancy.component';
import { TicketDuplicationComponent } from './pages/ticket-duplication/ticket-duplication.component';
import { SplitByCommaPipe } from "../../shared/pipes/split-by-comma.pipe";
import { DayWiseRevenueComponent } from './pages/revenue-report/day-wise-revenue/day-wise-revenue.component';
import { BookingOrdersComponent } from './pages/booking-orders/booking-orders.component';



@NgModule({
  declarations: [
    TicketCheckerReportComponent,
    EventWiseSalesComponent,
    SummarySalesComponent,
    EventRevenueComponent,
    RevenueSummaryComponent,
    DayWiseRevenueComponent,
    BillingDiscrepancyComponent,
    TicketDuplicationComponent,
    BookingOrdersComponent
  ],
  providers: [DatePipe],
  imports: [
    CommonModule,
    UIComponentModule,
    ReportsRoutingModule,
    SplitByCommaPipe
]
})
export class ReportsModule { }
