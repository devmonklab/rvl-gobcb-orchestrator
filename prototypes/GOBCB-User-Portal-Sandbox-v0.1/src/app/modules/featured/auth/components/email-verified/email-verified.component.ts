import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { OtpType } from '@modules/core/enums/Enums';
import { InitSignUpPayload, SendOtp } from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-email-verified',
  templateUrl: './email-verified.component.html',
  styleUrls: ['./email-verified.component.scss'],
  standalone: false,
})
export class EmailVerifiedComponent implements OnInit {
  private readonly identity: IdentityStoreService =
    inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly router: Router = inject(Router);
  private readonly languageService = inject(LanguageService);

  phone: string = '';
  loading: boolean = false;

  ngOnInit() {
    this.identity.getInitNewUser().subscribe((initSignUpPayload) => {
    this.storage.removeItem('email_resend_code_otpcounter');
      this.phone = initSignUpPayload?.phone ?? '';
      if (!this.phone) {
        this.phone = this.storage.getItem('rvl_init_register')?.phone ?? '';
        if (!this.phone) {
          const currentLang = this.languageService.getCurrentLanguage();
          this.router.navigate(['/', currentLang, 'auth/register']);
        }
      }
    });
  }

  nextPage() {
    const sendOtp: SendOtp = {
      type: OtpType.Phone,
      destination: this.phone,
    };

    this.identity.sendMobileOtp(sendOtp);
  }
}
