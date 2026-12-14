import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { LanguageService } from '@modules/shared/services/language.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

@Component({
  selector: 'app-phone-verified',
  templateUrl: './phone-verified.component.html',
  styleUrls: ['./phone-verified.component.scss'],
  standalone: false,
})
export class PhoneVerifiedComponent implements OnInit {
  phone: string = '';
  loading: boolean = false;

  
  private readonly router: Router = inject(Router);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly languageService = inject(LanguageService);
  private readonly navigationService = inject(NavigationService);


  ngOnInit() {
    this.identity.getInitNewUser().subscribe(initSignUpPayload => {
      this.phone = initSignUpPayload?.phone ?? '';
      this.storage.removeItem('phone_resend_code_otpcounter');
      if(!this.phone) {
        this.phone = this.storage.getItem("rvl_init_register")?.phone ?? '';
        if(!this.phone) {
          const currentLang = this.languageService.getCurrentLanguage();
          this.router.navigate(['/', currentLang, 'auth/register']);
        }
      }
    });
  }

  nextPage() {
    this.loading = true;

    setTimeout(() => {
      this.loading = false;
      this.navigationService.navigate(['auth', 'set-password']);
    }, 1000);
  }
}
