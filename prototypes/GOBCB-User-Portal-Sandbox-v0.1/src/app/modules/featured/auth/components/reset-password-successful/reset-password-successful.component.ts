import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { StorageService } from '@modules/core/services/storage.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

@Component({
  selector: 'app-reset-password-successful',
  templateUrl: './reset-password-successful.component.html',
  styleUrls: ['./reset-password-successful.component.scss'],
  standalone: false,
})
export class ResetPasswordSuccessfulComponent {
  loading: boolean = false;

  private readonly router: Router = inject(Router);
  private readonly storage: StorageService = inject(StorageService);
  private readonly navigationService = inject(NavigationService);

  redirectToLoginPage() {
    this.loading = true;

    setTimeout(() => {
      this.loading = false;
      this.storage.removeItem('pass_reset_resend_code_otpcounter');
      this.storage.removeItem('pass_reset_code_timestamp');
      this.navigationService.navigate(['auth', 'login']);
    }, 1000);
  }
}
