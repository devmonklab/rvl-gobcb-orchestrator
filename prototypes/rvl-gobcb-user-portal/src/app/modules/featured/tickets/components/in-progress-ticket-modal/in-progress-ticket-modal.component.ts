import { Component, inject } from "@angular/core";
import { MatDialogRef } from "@angular/material/dialog";

@Component({
  selector: 'app-in-progress-ticket-modal',
  templateUrl: './in-progress-ticket-modal.component.html',
  styleUrls: ['./in-progress-ticket-modal.component.scss'],
  standalone: false,
})
export class InProgressTicketModalComponent {

  private readonly dialogRef: MatDialogRef<InProgressTicketModalComponent> = inject(MatDialogRef);

  onClose(): void {
    this.dialogRef.close({ result: false });
  }

}