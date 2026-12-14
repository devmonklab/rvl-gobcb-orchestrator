import { Component, inject, OnInit } from '@angular/core';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogRef,
} from '@angular/material/dialog';
import { BookingApiService } from '@modules/core/services/api/booking-api.service';
import { TicketGenerationModalComponent } from '../ticket-generation-modal/ticket-generation-modal.component';

@Component({
  selector: 'app-request-tickets-modal',
  templateUrl: './request-tickets-modal.component.html',
  styleUrls: ['./request-tickets-modal.component.scss'],
  standalone: false,
})
export class RequestTicketsModalComponent {
  loading: boolean = false;
  bookingId: string;

  public data: { bookingId: string } = inject(MAT_DIALOG_DATA);
  private readonly dialogRefG: MatDialogRef<RequestTicketsModalComponent> = inject(MatDialogRef);

  confirmRequest(): void {
    this.dialogRefG.close({ result: true });
    this.loading = true;
  }

  closeReadyRequestModal() {
    this.dialogRefG.close({ result: false });
  }
}
