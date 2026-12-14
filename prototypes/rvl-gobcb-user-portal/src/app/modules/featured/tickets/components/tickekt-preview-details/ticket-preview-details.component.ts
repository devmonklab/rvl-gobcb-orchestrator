import {
  Component,
  ElementRef,
  EventEmitter,
  inject,
  Input,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { BookedTickets, Ticket, TicketHolderInfo } from '../../models/booked-tickets';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { BookingStatus, TicketStatus } from '@modules/core/enums/Enums';

@Component({
  selector: 'app-ticket-preview-details',
  templateUrl: './ticket-preview-details.component.html',
  styleUrls: ['./ticket-preview-details.component.scss'],
  standalone: false,
})
export class TicketPreviewDetailsComponent implements OnInit {
  @ViewChild('ticketContainer') ticketContainer!: ElementRef;
  @Input() ticket: Ticket;
  @Input() bookedTickets: BookedTickets;
  @Output() callBookedTickets: EventEmitter<{ ticketHolder: TicketHolderInfo }> = new EventEmitter<{ ticketHolder: TicketHolderInfo }>();

  loading: boolean = false;
  ticektUserForm: FormGroup;
  isDropdownOpen = true;

  ticketStatus = TicketStatus;
  bookingStatus = BookingStatus;
  priceIncludingVAT: string;
  priceInTicketPreview: string;
  
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly bookingApiService: BookingApiService = inject(BookingApiService);

  ngOnInit(): void {
    this.ticektUserForm = this.fb.group({
      phone: [
        this.ticket?.ticketHolderIdentification ?? '',
        [Validators.required, Validators.pattern('^[0-9]*$')],
      ],
      name: [this.ticket?.ticketHolderName ?? '', [Validators.required, Validators.maxLength(20)]],
    });
    
    const pricePerSeat = this.bookedTickets?.pricePerSeat || 0; // Default to 0 if undefined
    const VAT_RATE = 0.15;
    const priceIncludingVAT = pricePerSeat * (1 + VAT_RATE);
    this.priceIncludingVAT = priceIncludingVAT.toFixed(2).toString();
    const discount = this.bookedTickets?.discount || 0;
    const numberOfSeats = this.bookedTickets?.numberOfSeats;
    if(this.bookedTickets?.isVatInclusive)
    {
      this.priceInTicketPreview = ( pricePerSeat - (discount / numberOfSeats)).toFixed(2).toString();
    }
    else
    {
      this.priceInTicketPreview = ( pricePerSeat + this.calculateVAT(pricePerSeat, this.bookedTickets?.eventDetails?.vat ,this.bookedTickets?.eventDetails?.isVatPercentage) - (discount / numberOfSeats)).toFixed(2).toString();
    }
  }

  calculateVAT(subTotal: number, vat: number, isPercentage: boolean): number {
    if (isPercentage) return (subTotal * vat) / 100;
    else return vat;
  }

  patchFormValues(ticketHolder: TicketHolderInfo): void {
    this.ticektUserForm.patchValue({
      phone: ticketHolder?.ticketHolderIdentification || '',
      name: ticketHolder?.ticketHolderName || '',
    });
  }

  get ticketholderNamePlaceholder(): string {
    return this.bookedTickets.status === BookingStatus.Paid ? 'Enter ticketholder name' : '';
  }

  get ticketholderPhonePlaceholder(): string {
    return this.bookedTickets.status === BookingStatus.Paid ? 'Enter phone number' : '';
  }


  onSubmit(): void {
    if (this.ticektUserForm.valid) {
      const ticketUser = this.ticektUserForm.value;

      const ticketHolder: TicketHolderInfo = {
        id: this.ticket.id,
        ticketHolderName: ticketUser.name,
        ticketHolderIdentification: ticketUser.phone,
      };

      this.loading = true;
      this.bookingApiService.updateTicketHoldersInfo(ticketHolder).subscribe({
        next: (res) => {

          this.patchFormValues(ticketHolder);

          setTimeout(() => {
            this.isDropdownOpen = false; // Close the dropdown after submission
          }, 1000);

          setTimeout(() => {
            if (res) this.callBookedTickets.emit({ ticketHolder });
            this.loading = false;
            this.isDropdownOpen = true; // Re-enable the dropdown after submission
          }, 2000);
        },
        error: (err) => {
          setTimeout(() => {
            this.isDropdownOpen = false; // Close the dropdown after submission
          }, 1000);

          setTimeout(() => {
            this.loading = false;
            this.isDropdownOpen = true; // Re-enable the dropdown after submission
          }, 2000);
        },
      });
    }
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    const allowedKeys = [
      'Backspace',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Delete',
    ];
    const controlKeys = ['c', 'v', 'a'];
    const input = event.target as HTMLInputElement;
    const cursorPosition = input.selectionStart || 0;
    const isFirstPosition = cursorPosition === 0;
    const isNumberKey = !isNaN(Number(event.key));

    const isCopyPaste = event.ctrlKey && controlKeys.includes(event.key.toLowerCase());

    if (
      (event.key === '0' && isFirstPosition) ||
      (!allowedKeys.includes(event.key) && !isNumberKey && !isCopyPaste) ||
      (input.value.length >= 10 &&
        !allowedKeys.includes(event.key) &&
        !isCopyPaste)
    ) {
      event.preventDefault();
    }
  }

  shareTicket(ticket: Ticket): void {

    this.bookingApiService.shareTicketByTicketNumber(ticket.ticketNumber).subscribe(ticketUrl => {
      const url = ticketUrl;
      const text = `<a href="${url}">Check out this link</a>`;
      if (navigator.share) {
        navigator.share({
          title: 'Share Ticket',
          text: text,
          url: url,
        }).catch();
      } else {
        const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
        window.open(whatsappUrl, '_blank');
      }
    });
  }

  downloadTicket(ticket: Ticket): void {
    
    this.bookingApiService.downloadTicketByTicketNumber(ticket.ticketNumber).subscribe(blob => {
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `${ticket.ticketNumber}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.URL.revokeObjectURL(url);
    });
  }

  formatVenueType(venueType: string): string {
    if (!venueType) return '';
    return venueType.replace(/Hall/g, ' Hall');
  }

  getAttributeTranslationKey(attributeName: string): string {
    if (!attributeName) return '';
    const key = attributeName.toUpperCase().replace(/\s+/g, '_');
    return `TICKET_GENERIC.${key}`;
  }

}
