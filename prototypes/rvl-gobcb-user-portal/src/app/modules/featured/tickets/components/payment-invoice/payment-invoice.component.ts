import { Component, inject, Input, OnChanges } from '@angular/core';
import { BookedTickets } from '../../models/booked-tickets';
import { ActivatedRoute, Router } from '@angular/router';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { Clipboard } from '@angular/cdk/clipboard';
import { MatSnackBar } from '@angular/material/snack-bar';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-payment-invoice',
  standalone: false,
  
  templateUrl: './payment-invoice.component.html',
  styleUrl: './payment-invoice.component.scss'
})
export class PaymentInvoiceComponent implements OnChanges {
  
  ticketDetails : any = {};
  errorMessage: string = '';
  formattedErrorMessage: string = '';
  publicId: string = '';
  userProfile: UserProfile;
  copyMessage : boolean = false;
  @Input() bookedTickets: BookedTickets;

  private readonly bookingApiService: BookingApiService = inject(BookingApiService);
  private readonly router: Router = inject(Router);
  private readonly route: ActivatedRoute = inject(ActivatedRoute);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly clipboard: Clipboard = inject(Clipboard);
  private readonly languageService = inject(LanguageService);  

  ngOnChanges() {
    this.route.paramMap.subscribe((params) => {
      this.publicId = params.get('id');
    });
  this.ticketDetails = { ...this.bookedTickets};
  this.identity.getUserProfile().subscribe(user => this.userProfile = user)

  }

  onBackClick() {
    const currentLang = this.languageService.getCurrentLanguage();
    this.router.navigate(['/', currentLang, 'tickets']);
  }


  subTotal(): number {
    return this.pricePerTicket() * this.ticketDetails?.numberOfSeats
  }

  pricePerTicket(): number {
    let pricePerSeat = this.ticketDetails.pricePerSeat

    if(this.ticketDetails?.isVatInclusive)
    {
      pricePerSeat = pricePerSeat - this.calculateInclusiveVAT(this.ticketDetails.pricePerSeat, this.ticketDetails.eventDetails.vat , this.ticketDetails.eventDetails.isVatPercentage)
    }
    else 
    {
      pricePerSeat = pricePerSeat
    }

    return pricePerSeat;
  }

calculateInclusiveVAT(subTotal: number, vat: number, isPercentage: boolean): number {
  if (isPercentage && vat > 0) {
    const basePrice = (100 * subTotal) / (100 + vat); // This is correct
    return parseFloat(((subTotal - basePrice)).toFixed(4)); // This is the VAT portion
  } else {
    return vat;
  }
}

  calculateVAT(subTotal: number, vat: number, isPercentage: boolean): number {
  if (isPercentage) return (subTotal * vat) / 100;
    else return vat;
  }

  copyOrderId(orderId: string){
    if(orderId){
      this.clipboard.copy(orderId);
      this.copyMessage = true;
      setTimeout(() => this.copyMessage = false, 2000);
    }
  }

  downloadInvoice() {
    if (!this.publicId) {
      this.showErrorMessage('Authentication error! Failed to download the invoice!') ;
      return;
    }

    const eventName = this.ticketDetails?.eventDetails?.eventName || 'Invoice';
    const fileName = `${eventName.replace(/\s+/g, '_')}-invoice.pdf`;
  
    this.bookingApiService.downloadInvoice(this.publicId).subscribe({
      next: (response: Blob) => {
        const fileURL = window.URL.createObjectURL(response);
        const link = document.createElement('a');
        link.href = fileURL;
        link.download = fileName;
        link.click();
        window.URL.revokeObjectURL(fileURL);
        this.errorMessage = '';
      },
      error: (error) => {
        this.showErrorMessage ('Download Failed! Please try again later. Thank you for your patience!') ;
      }
    });
  }

  showErrorMessage(message: string) {
    this.errorMessage = message;
    this.formattedErrorMessage = message.split('!').join('!<br/>');
    setTimeout(() => {
      this.errorMessage = '';
      this.formattedErrorMessage = '';
    }, 4000);
  }
  
  getPaymentInfo() {
    if (!this.ticketDetails?.paymentInfo) {
      return { method: 'N/A', transactionId: 'N/A' };
    }
  
    try {
      const paymentInfo = JSON.parse(this.ticketDetails.paymentInfo);
      const data = paymentInfo.data || {};
  
      if (data.payment_method && data.txn_id) {
        const transactionMethod = data.payment_method || 'N/A';
        const transactionId = data.txn_id || 'N/A';
        return { transactionMethod, transactionId };
      }
  
      if (data.card_type && data.tran_id) {
        const transactionMethod = data.card_type || 'N/A';
        const transactionId = data.tran_id || 'N/A';
        return { transactionMethod, transactionId };
      }
  
      return { method: 'N/A', transactionId: 'N/A' };
    } catch (error) {
      return { method: 'N/A', transactionId: 'N/A' };
    }
  }
  
}
