import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { TicketPurchase } from '../../models/ticket-purchase';
import { VenueDetails } from '../../models/venue-details';
import { Router } from '@angular/router';
import { AnalyticsService } from '@modules/shared/services/analytics.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-complete-payment-modal',
  templateUrl: './complete-payment-modal.component.html',
  styleUrls: ['./complete-payment-modal.component.scss'],
  standalone: false,
})
export class CompletePaymentModalComponent {
  loading: boolean = false;
  ticketPurchase: TicketPurchase;
  venueDetails: VenueDetails;
  userProfile: UserProfile;
  error: string = '';

  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  private readonly dialogRef: MatDialogRef<CompletePaymentModalComponent> = inject(MatDialogRef);
  private readonly router: Router = inject(Router);
  private readonly analytics: AnalyticsService = inject(AnalyticsService);
  private readonly languageService = inject(LanguageService);
  public data: { ticketPurchase: TicketPurchase; venueDetails: VenueDetails; userProfile: UserProfile } = inject(MAT_DIALOG_DATA);

  ngOnInit(): void {
    this.ticketPurchase = this.data?.ticketPurchase;
    this.venueDetails = this.data?.venueDetails;
    this.userProfile = this.data?.userProfile;
  }

  onSubmit(): void {
    if (!this.loading) {
      this.loading = true;
      this.analytics.logButtonClick(`Purchase-Button_eventId_${this.ticketPurchase?.eventId}`, this.userProfile?.user_data?.user_id);
      this.bookingApiService.ticketPurchase(this.ticketPurchase).subscribe({
        next: (booked) => {
          if (booked?.checkoutUrl) {
            window.location.href = booked.checkoutUrl;
            this.loading = false;
            this.dialogRef.close();
          }
        },
        error: (err) => {
          this.analytics.logError(err?.error?.title);
          this.error = err?.error?.title;
          this.loading = false;
        },
      });
    }
  }

  onClose(): void {
    this.dialogRef.close();
  }

  goToAllEvents(): void {
    this.dialogRef.close();
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'events']);
  }
}
