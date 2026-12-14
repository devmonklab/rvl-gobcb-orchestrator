import { Component, inject, OnInit, OnDestroy, NgZone } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { InitSignUpPayload } from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UtilityService } from '@modules/shared/services/utility.service';
import { noLeadingSpaceValidator } from '@modules/shared/validators/no-leading-space-validator';
import { formatISO } from 'date-fns';
import { NavigationService } from '@modules/shared/services/navigation.service';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { Subject, takeUntil } from 'rxjs';
import { environment } from 'environments/environment';
import awsConfig from '@modules/core/config/awsConfig';

@Component({
  selector: 'app-user-registration',
  templateUrl: './user-registration.component.html',
  styleUrls: ['./user-registration.component.scss'],
  standalone: false,
})

export class UserRegistrationComponent implements OnInit, OnDestroy {
  registrationForm: FormGroup;

  verificationTypes = [
    { value: 'nid', display: 'National ID' },
    { value: 'passport', display: 'Passport' },
  ];

  error: string = '';
  loading: boolean = false;
  oneIdRegisterLoading: boolean = false;
  selectedVerificationId: string = '';
  currentLang: string = 'en';
  poweredByImageUrl: string = '';

  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly navigationService: NavigationService = inject(NavigationService);
  private readonly commonStoreService = inject(CommonStoreService);
  private readonly ngZone = inject(NgZone);
  private destroy$ = new Subject<void>();

  ngOnInit() {
    this.currentLang = this.navigationService.getCurrentLanguage();

    this.commonStoreService.loadHeaderFooterData();
    this.commonStoreService.getHeaderFooterData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          if (data?.poweredByImageUrl) {
            this.poweredByImageUrl = data.poweredByImageUrl;
          }
        }
      });

    this.registrationForm = this.fb.group({
      name: ['', [Validators.required, noLeadingSpaceValidator()]],
      phone: [
        '',
        [
          Validators.required,
          // this.validPhoneNumberValidator(),
          Validators.maxLength(10),
          Validators.minLength(10),
        ],
      ],
      email: ['', [Validators.required, Validators.email, noLeadingSpaceValidator()]],
      checked: [false, [this.mustBeTrueValidator()]],
    });

    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.registrationForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });
  }

  onSelectionChange(selectedVerificationId: string) {
    this.selectedVerificationId = selectedVerificationId;
    this.registrationForm.get('verification_id')?.setValue('');
    this.registrationForm.get('verification_id')?.setErrors(null);
  }

  verificationIdValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const verificationType =
        this.registrationForm?.get('verification_type')?.value;
      const value = control.value;

      if (!verificationType || !value) {
        return null; // Skip validation if no type or value is provided
      }

      if (verificationType === 'nid') {
        const isValidNid =
          /^\d+$/.test(value) &&
          (value.length === 10 || value.length === 13 || value.length === 17);
        return isValidNid ? null : { invalidNid: true };
      }

      if (verificationType === 'passport') {
        const isValidPassport = /^[a-zA-Z0-9]+$/.test(value);
        return isValidPassport ? null : { invalidPassport: true };
      }

      return null;
    };
  }

  validPhoneNumberValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const value = control.value || '';
      if (
        value.startsWith('+') ||
        value.startsWith('880') ||
        value.startsWith('80') ||
        value.startsWith('0')
      ) {
        return { invalidPhoneNumber: true };
      }

      const isNumeric = /^\d+$/.test(value);
      return isNumeric ? null : { invalidPhoneNumber: true };
    };
  }

  getMinAge(): string {
    const birthDate = new Date();
    birthDate.setFullYear(birthDate.getFullYear() - 12);
    return formatISO(new Date(birthDate)) ?? '';
  }

  onSubmit() {
    if (this.registrationForm.valid) {
    } else {
    }
  }

  onNameKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onEmailKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onAddressKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    this.utility.onPhoneNumberKeyDown(event);
  }

  onPhonePaste(event: ClipboardEvent): void {
    const cleanedData = this.utility.onPhoneNumberPaste(event);
    const controlName = 'phone'; // Replace with the name of your FormControl
    this.registrationForm.get(controlName)?.setValue(cleanedData);
  }

  register() {
    if (this.registrationForm.valid && !this.loading) {
      const phone = `+880${this.registrationForm.get('phone')?.value}`;
      const email = this.registrationForm.get('email')?.value;
      const name = this.registrationForm.get('name')?.value;

      const initSignUpPayload: InitSignUpPayload = {
        name: name,
        phone: phone,
        email: email.toLowerCase(),
        dob: '1900-01-01',
        address: 'n/a',
        verification_type: 'mobile',
        verification_id: '0123456789'
      };

      this.identity.initNewUser(initSignUpPayload);
    }
  }

  onEnterKeyPress(): void {
    if (this.registrationForm.valid) {
      this.register();
    }
  }

  onSSORegister(): void {
    this.oneIdRegisterLoading = true;
    // Flag flow in storage so other parts can detect registration context
    localStorage.setItem('oneid_register', 'true');

    try {
      // Get OneID registration URL from config (prefer awsConfig.Auth.oneIdRegisterUrl)
      const oneIdBaseUrl = (awsConfig as any).Auth?.oneIdRegisterUrl || (environment as any).aws?.oneIdRegisterUrl;
      if (!oneIdBaseUrl) {
        throw new Error('OneID registration URL is not configured');
      }

      // Build login page URL with current language
      const loginPageUrl = `${window.location.origin}/${this.currentLang}/auth/login`;

      // Build final OneID registration URL with redirect back to login
      const oneIdRegisterUrl = `${oneIdBaseUrl}?redirect_to=${encodeURIComponent(loginPageUrl)}`;

      // Centered popup config
      const width = 500;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      // Open popup
      const popup = window.open(
        oneIdRegisterUrl,
        'OneID Registration',
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,scrollbars=yes,resizable=yes`
      );

      // Popup blocked
      if (!popup || popup.closed) {
        this.oneIdRegisterLoading = false;
        localStorage.removeItem('oneid_register');
        this.error = 'Popup was blocked. Please allow popups for this site and try again.';
        return;
      }

      // Stop loading once popup opened
      this.oneIdRegisterLoading = false;

      // Monitor popup: if it navigates to login or closes, redirect parent
      const popupCheck = setInterval(() => {
        // If popup still open, attempt to read its URL (may throw cross-origin until redirected)
        if (popup && !popup.closed) {
          try {
            const popupUrl = popup.location.href;
            if (popupUrl.includes('/auth/login')) {
              clearInterval(popupCheck);
              setTimeout(() => {
                try { popup.close(); } catch {}
                localStorage.removeItem('oneid_register');
                this.ngZone.run(() => this.navigationService.navigate(['auth', 'login']));
              }, 500);
            }
          } catch {
            // Cross-origin while on OneID domain; ignore and keep polling
          }
        } else {
          // Popup closed manually — clear flag and stop
          clearInterval(popupCheck);
          localStorage.removeItem('oneid_register');
        }
      }, 500);
    } catch (err: any) {
      this.oneIdRegisterLoading = false;
      localStorage.removeItem('oneid_register');
      this.error = err?.message || 'Registration failed. Please try again.';
    }
  }

  mustBeTrueValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      return control.value === true ? null : { mustBeTrue: true };
    };
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
