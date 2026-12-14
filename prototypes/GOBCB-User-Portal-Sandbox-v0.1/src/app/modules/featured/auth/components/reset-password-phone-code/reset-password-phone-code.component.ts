import { Component, inject, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormArray,
  FormBuilder,
  FormGroup,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import {
  InitSignUpPayload,
  ResetPassword,
  ResetPasswordRequest,
  SendOtp,
  SignUpPayload,
  VerifyOtp,
} from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { UtilityService } from '@modules/shared/services/utility.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-reset-password-phone-code',
  templateUrl: './reset-password-phone-code.component.html',
  styleUrls: ['./reset-password-phone-code.component.scss'],
  standalone: false,
})
export class ResetPasswordPhoneCodeComponent implements OnInit {
  verificationForm: FormGroup;
  phone: string = '';
  resendTimer: number = 0; // Resend cooldown timer
  sentOtpCounter: number = 0;

  private readonly router: Router = inject(Router);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly languageService = inject(LanguageService);

  initSignUpPayload: InitSignUpPayload = null;
  error: string = '';
  loading: boolean = false;
  timerInterval: any;

  ngOnInit(): void {
    this.identity.getResetPasswordRequest().subscribe((request) => {
      this.phone = request?.phone ?? '';
      if (!this.phone) {
        this.phone = this.storage.getItem('rvl_reset_pass')?.phone ?? '';
        if (!this.phone) {
          const currentLang = this.languageService.getCurrentLanguage();
          this.router.navigate(['/', currentLang, 'auth', 'login']);
        }
      }
    });

    this.verificationForm = this.fb.group({
      code: this.fb.array(
        Array(6)
          .fill(null)
          .map(() =>
            this.fb.control('', [
              Validators.required,
              Validators.pattern(/^\d$/),
            ])
          )
      ),
    });

    const storedTimestamp = this.storage.getItem('pass_reset_code_timestamp');
    this.sentOtpCounter = +this.storage.getItem('pass_reset_resend_code_otpcounter') || 0;
    if (storedTimestamp) {
      const elapsed = Math.floor(
        (Date.now() - parseInt(storedTimestamp, 10)) / 1000
      );
      const totalDuration = 120; // 120 seconds timer
      this.resendTimer = Math.max(totalDuration - elapsed, 0);

      if (this.resendTimer > 0) {
        this.startResendTimer(); // Only start if there's time left
      }
    } else {
     // this.startResendTimer(); // Start the timer if no timestamp is found
    }

    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.verificationForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });

    this.passwordForm = this.fbp.group(
      {
        password: [
          '',
          [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(
              /^(?=.*\d)(?=.*[@$!%*?&#])(?=.*[a-z])(?=.*[A-Z])[^\s]{8,}$/
            ),
          ],
        ],
        confirmPassword: ['', [Validators.required]],
      },
      { validators: this.passwordsMatchValidator }
    );

    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.passwordForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });

    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.passwordForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });
  }

  onConfirmPasswordKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onPasswordKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  // Handles when the code input is complete
  onCodeComplete(code: string): void {
    if (this.verificationForm.valid) {
      // You can add additional logic if needed
    }
  }

  get codeControls(): FormArray {
    return this.verificationForm.get('code') as FormArray;
  }

  isCodeComplete(): boolean {
    return (
      this.codeControls.valid && this.codeControls.value.join('').length === 6
    );
  }

  // Resend code logic
  // resendCode(): void {
  //   // if (this.resendTimer === 0 && this.sentOtpCounter < 3) {
  //   //   const resetPasswordRequest: ResetPasswordRequest = {
  //   //     phone: this.phone,
  //   //   };
  //   //   this.identity.resetPasswordRequest(resetPasswordRequest);
  //   //   this.startResendTimer();
  //   //   this.sentOtpCounter++;
  //   // }
  // }

  resendCode(): void {
    if (this.resendTimer === 0 && this.sentOtpCounter < 3) {
      const resetPasswordRequest: ResetPasswordRequest = {
        phone: this.phone,
      };
      this.identity.resetPasswordRequest(resetPasswordRequest);
      this.startResendTimer();
      this.sentOtpCounter++;
      this.storage.setItem(
        'pass_reset_resend_code_otpcounter',
        this.sentOtpCounter
      );
      this.storage.setItem('pass_reset_code_timestamp', Date.now().toString());
    }
  }

  private startResendTimer(): void {
    if (this.resendTimer === 0) {
      this.resendTimer = 120; // Reset to 120 seconds if starting fresh
    }
    this.timerInterval = setInterval(() => {
      this.resendTimer--;
      if (this.resendTimer <= 0) {
        clearInterval(this.timerInterval);
        this.storage.removeItem('pass_reset_code_timestamp');
      }
    }, 1000);
  }

  // Start or restart the resend code timer
  // private startResendTimer(): void {
  //   this.resendTimer = 120; // 60 seconds timer
  //   const interval = setInterval(() => {
  //     this.resendTimer--;
  //     if (this.resendTimer <= 0) {
  //       clearInterval(interval);
  //     }
  //   }, 1000);
  // }

  passwordForm: FormGroup;
  hidePassword = true;
  hideConfirmPassword = true;

  private readonly fbp: FormBuilder = inject(FormBuilder);
  userid: string = '';
  // error: string = '';
  // loading: boolean = false;

  // Custom Validator for matching passwords
  private passwordsMatchValidator: ValidatorFn = (
    form: AbstractControl
  ): null => {
    const passwordControl = form.get('password');
    const confirmPasswordControl = form.get('confirmPassword');

    if (passwordControl && confirmPasswordControl) {
      const password = passwordControl.value;
      const confirmPassword = confirmPasswordControl.value;

      // Clear previous error to prevent lingering errors
      if (confirmPasswordControl.hasError('passwordsMismatch')) {
        confirmPasswordControl.setErrors(null);
      }

      // Set the error if passwords do not match
      if (password && confirmPassword && password !== confirmPassword) {
        confirmPasswordControl.setErrors({ passwordsMismatch: true });
      }
    }

    // Return null to ensure no error is set on the entire form
    return null;
  };

  togglePasswordVisibility(event: Event): void {
    event.preventDefault();
    this.hidePassword = !this.hidePassword;
  }

  toggleConfirmPasswordVisibility(event: Event): void {
    event.preventDefault();
    this.hideConfirmPassword = !this.hideConfirmPassword;
  }

  onSubmit() {
    if (this.isFormsValid() && !this.loading) {
      const passwordForm = this.passwordForm.value;
      const verificationForm = this.verificationForm.value;

      const code = verificationForm.code.join('');

      const resetPassword: ResetPassword = {
        password: passwordForm.confirmPassword,
        phone: this.phone,
        otp: code,
      };
      this.identity.resetPassword(resetPassword);
    }
  }

  // Convenience getter for form controls
  get password() {
    return this.passwordForm.get('password');
  }

  get confirmPassword() {
    return this.passwordForm.get('confirmPassword');
  }

  isFormsValid(): boolean {
    // Check if both forms are valid
    return (
      this.verificationForm?.valid &&
      this.passwordForm?.valid &&
      this.isCodeComplete()
    );
  }
}
