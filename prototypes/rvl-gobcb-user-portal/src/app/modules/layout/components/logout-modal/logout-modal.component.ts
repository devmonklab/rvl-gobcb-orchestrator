import { Component, inject, OnInit } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-logout-modal',
  templateUrl: './logout-modal.component.html',
  styleUrls: ['./logout-modal.component.scss'],
  standalone: false,
})
export class LogoutModalComponent implements OnInit {
  loading: boolean = false;
  bookingId: string;
  // ticketBooking: TicektBooking;
  public data: { bookingId: string } = inject(MAT_DIALOG_DATA);
  // private readonly bookingApiService: BookingApiService =
  //   inject(BookingApiService);
  private readonly dialogRefG: MatDialogRef<LogoutModalComponent> =
    inject(MatDialogRef);
  // private readonly dialog: MatDialog = inject(MatDialog);
  // public data: { ticketBooking: TicektBooking } = inject(MAT_DIALOG_DATA);

  ngOnInit(): void {
    // this.bookingId = this.data?.bookingId;
  }

  loggedOut(): void {
    this.dialogRefG.close({ result: true });
    this.loading = true;
  }

  loggedIn() {
    this.dialogRefG.close({ result: false });
  }
}
