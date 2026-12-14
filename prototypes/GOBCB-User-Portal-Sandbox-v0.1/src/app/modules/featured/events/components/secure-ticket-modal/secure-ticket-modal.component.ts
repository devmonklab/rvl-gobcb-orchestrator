import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { IsProfileCompleted } from '@modules/core/enums/Enums';

@Component({
  selector: 'app-secure-ticket-modal',
  templateUrl: './secure-ticket-modal.component.html',
  styleUrls: ['./secure-ticket-modal.component.scss'],
  standalone: false,
})
export class SecureTicketModalComponent implements OnInit, OnDestroy {
  loading: boolean = false;
  isAuthenticated: boolean;
  isProfileCompleted = IsProfileCompleted;
  private readonly dialogRefG: MatDialogRef<SecureTicketModalComponent> = inject(MatDialogRef);
  public data: { isAuthenticated: boolean } = inject(MAT_DIALOG_DATA);

  ngOnInit(): void {
    this.isAuthenticated = this.data?.isAuthenticated;
  }

  ngOnDestroy(): void {
  }

  redirectToLogin() {
    this.dialogRefG.close({ result: 'login' });
    this.loading = true;
  }

  redirectToRegister() {
    this.dialogRefG.close({ result: 'register' });
  }

  redirectToProfile() {
    this.dialogRefG.close({ result: 'profile' });
  }

  close() {
    this.dialogRefG.close();
  }
}