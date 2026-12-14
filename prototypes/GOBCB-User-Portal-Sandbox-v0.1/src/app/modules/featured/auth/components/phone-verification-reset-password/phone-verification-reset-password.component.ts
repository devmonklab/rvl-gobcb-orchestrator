import { Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ResetPasswordRequest } from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UtilityService } from '@modules/shared/services/utility.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

@Component({
  selector: 'app-phone-reset-password',
  templateUrl: './phone-verification-reset-password.component.html',
  styleUrls: ['./phone-verification-reset-password.component.scss'],
  standalone: false,
})
export class PhoneVerificationResetPasswordComponent implements OnInit {
  phoneResetPasswordForm: FormGroup;
  showNumber = false;
  isMFARequired = false;
  mfaResponse: any;
  loading: boolean = false;
  currentLang: string = 'en';

  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly navigationService: NavigationService = inject(NavigationService);

  error: string = '';
  success: string = '';

  ngOnInit(): void {
    this.currentLang = this.navigationService.getCurrentLanguage();
    this.phoneResetPasswordForm = this.fb.group({
      phone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[1-9][0-9]{9}$/),
          Validators.maxLength(10),
          Validators.minLength(10),
        ],
      ],
    });

    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.identity
      .getSuccessState()
      .subscribe((success) => (this.success = success));
    this.phoneResetPasswordForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
      this.identity.clearSuccessState();
    });

    // this.phoneResetPasswordForm.valueChanges.subscribe(() => {
    //   if (this.loginError) {
    //     this.loginError = false;
    //   }
    // });
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    this.utility.onPhoneNumberKeyDown(event);
  }

  onPhonePaste(event: ClipboardEvent): void {
    const cleanedData = this.utility.onPhoneNumberPaste(event);
    const controlName = 'phone'; // Replace with the name of your FormControl
    this.phoneResetPasswordForm.get(controlName)?.setValue(cleanedData);
  }

  toggleNumberVisibility(): void {
    event.preventDefault();
    this.showNumber = !this.showNumber;
  }

  onSubmit(): void {
    if (!this.loading) {
      if (this.phoneResetPasswordForm.invalid) {
        this.phoneResetPasswordForm.markAllAsTouched();
        return;
      }

      const { phone } = this.phoneResetPasswordForm.value;
      const formattedPhone = `+880${phone}`;

      const resetPasswordRequest: ResetPasswordRequest = {
        phone: formattedPhone,
      };

      this.identity.resetPasswordRequest(resetPasswordRequest);
    }
  }
}
