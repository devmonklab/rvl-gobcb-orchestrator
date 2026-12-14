import { Component, inject, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-ticket-generation-modal',
  templateUrl: './ticket-generation-modal.component.html',
  styleUrls: ['./ticket-generation-modal.component.scss'],
  standalone: false,
})
export class TicketGenerationModalComponent {
  private readonly dialogRef: MatDialogRef<TicketGenerationModalComponent> = inject(MatDialogRef);
  loading: any;

  onClose() {
    this.dialogRef.close({ result: false });
  }
}
