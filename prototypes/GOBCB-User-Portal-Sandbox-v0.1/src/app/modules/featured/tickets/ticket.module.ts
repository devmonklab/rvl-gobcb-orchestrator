import { NgModule } from '@angular/core';
import { SharedModule } from '@modules/shared/shared.module';
import { provideHttpClient, withFetch } from '@angular/common/http';
import { TicketRoutingModule } from './ticket-routing.module';
import { AllBookingsPageComponent } from './pages/all-bookings-page/all-bookings-page.component';
import { BookingDetailsComponent } from './pages/booking-details/booking-details.component';
import { TicketPreviewComponent } from './components/ticket-preview/ticket-preview.component';
import { TicketEventDetailsComponent } from './components/ticket-event-details/ticket-event-details.component';
import { TicketPreviewDetailsComponent } from './components/tickekt-preview-details/ticket-preview-details.component';
import { StadiumSeatPageComponent } from './pages/stadium-seat-page/stadium-seat-page.component';
import { CompletePaymentModalComponent } from './components/complete-payment-modal/complete-payment-modal.component';
import { TicketGenerationModalComponent } from './components/ticket-generation-modal/ticket-generation-modal.component';
import { RequestTicketsModalComponent } from './components/request-tickets-modal/request-tickets-modal.component';
import { InProgressTicketModalComponent } from './components/in-progress-ticket-modal/in-progress-ticket-modal.component';
import { PaymentInvoiceComponent } from './components/payment-invoice/payment-invoice.component';
import { ReactiveFormsModule } from '@angular/forms';
import { MatRippleModule } from '@angular/material/core';
@NgModule({
  declarations: [
    AllBookingsPageComponent,
    BookingDetailsComponent,
    TicketPreviewComponent,
    TicketPreviewDetailsComponent,
    StadiumSeatPageComponent,
    CompletePaymentModalComponent,
    TicketEventDetailsComponent,
    TicketGenerationModalComponent,
    RequestTicketsModalComponent,
    InProgressTicketModalComponent,
    PaymentInvoiceComponent,
  ],
  imports: [
    SharedModule,
    TicketRoutingModule,
    ReactiveFormsModule,
    MatRippleModule
  ],
  exports: [],
  providers: [provideHttpClient(withFetch())],
})
export class TicketModule {}
