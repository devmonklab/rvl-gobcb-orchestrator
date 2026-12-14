import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AllBookingsPageComponent } from './pages/all-bookings-page/all-bookings-page.component';
import { BookingDetailsComponent } from './pages/booking-details/booking-details.component';
import { StadiumSeatPageComponent } from './pages/stadium-seat-page/stadium-seat-page.component';
import { VenueDetailsResolverService } from './resolvers/venue-details.resolver.service';

const routes: Routes = [
  { path: '', component: AllBookingsPageComponent },
  { path: ':id/seats', component: StadiumSeatPageComponent,
    resolve: {
      venueDetails: VenueDetailsResolverService
    }
  },
  { path: 'ticket-details/:id', component: BookingDetailsComponent },
  { path: 'payment-invoice/:id', component: BookingDetailsComponent }
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class TicketRoutingModule {}
