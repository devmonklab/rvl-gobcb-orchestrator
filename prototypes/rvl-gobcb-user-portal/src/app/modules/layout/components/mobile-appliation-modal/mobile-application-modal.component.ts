import { Component, inject, Input } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-mobile-application-modal',
  templateUrl: './mobile-application-modal.component.html',
  styleUrls: ['./mobile-application-modal.component.scss'],
  standalone: false,
})
export class MobileApplicationModalComponent {
  isIOSDevice: boolean = false;
  private readonly dialogRef: MatDialogRef<MobileApplicationModalComponent> = inject(MatDialogRef);
  public data: { isIOSDevice: boolean } = inject(MAT_DIALOG_DATA);

  ngOnInit(): void {
    this.isIOSDevice = this.data.isIOSDevice 
  }

  onClose(): void {
    this.dialogRef.close();
  }

}
