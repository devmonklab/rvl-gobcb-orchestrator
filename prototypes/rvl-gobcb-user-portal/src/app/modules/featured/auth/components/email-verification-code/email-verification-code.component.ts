import { Component, inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import {
  InitSignUpPayload,
  SendOtp,
  VerifyOtp,
} from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { OtpType } from '@modules/core/enums/Enums';
import { StorageService } from '@modules/core/services/storage.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-email-verification-code',
  templateUrl: './email-verification-code.component.html',
  styleUrls: ['./email-verification-code.component.scss'],
  standalone: false,
})
export class EmailVerificationCodeComponent implements OnInit {
  verificationForm!: FormGroup;
  resendTimer: number = 0; // Countdown timer for resending the code
  sentOtpCounter: number = 0;
  timerInterval: any;
  email: string = '';

  private readonly router: Router = inject(Router);
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly identity: IdentityStoreService =
    inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly languageService = inject(LanguageService);

  initSignUpPayload: InitSignUpPayload = null;
  error: string = '';
  loading: boolean = false;

  ngOnInit(): void {
    this.identity.getInitNewUser().subscribe((initSignUpPayload) => {
      this.initSignUpPayload = initSignUpPayload;
      this.email = initSignUpPayload?.email ?? '';
      if (!this.email) {
        this.email = this.storage.getItem('rvl_init_register')?.email ?? '';
        if (!this.email) {
          const currentLang = this.languageService.getCurrentLanguage();
          this.router.navigate(['/', currentLang, 'auth/register']);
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

    const storedTimestamp = this.storage.getItem('email_resend_code_timestamp');
    this.sentOtpCounter = +this.storage.getItem('email_resend_code_otpcounter') || 0;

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
    //  this.startResendTimer(); // Start the timer if no timestamp is found
    }

    // this.startResendTimer();
    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.verificationForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });
  }

  get codeControls(): FormArray {
    return this.verificationForm.get('code') as FormArray;
  }

  isCodeComplete(): boolean {
    return (
      this.codeControls.valid && this.codeControls.value.join('').length === 6
    );
  }

  verifyCode(): void {
    if (this.isCodeComplete() && this.email && !this.loading) {
      const form = this.verificationForm.value;
      const code = form.code.join('');

      const verifyOtp: VerifyOtp = {
        type: OtpType.Email,
        destination: this.email,
        otp: code,
      };

      this.identity.verifyEmailOtp(verifyOtp);
    }
  }

  resendCode(): void {
    if (this.resendTimer === 0 && this.sentOtpCounter < 3) {
      const sendOtp: SendOtp = {
        type: OtpType.Email,
        destination: this.email,
      };
      this.identity.sendEmailOtp(sendOtp);
      this.startResendTimer();
      this.sentOtpCounter++;
      this.storage.setItem(
        'email_resend_code_otpcounter',
        this.sentOtpCounter
      );
      this.storage.setItem(
        'email_resend_code_timestamp',
        Date.now().toString()
      );
    }
  }

  onCodeComplete(code: string): void {}

  private startResendTimer(): void {
    if (this.resendTimer === 0) {
      this.resendTimer = 120; // Reset to 120 seconds if starting fresh
    }
    this.timerInterval = setInterval(() => {
      this.resendTimer--;
      if (this.resendTimer <= 0) {
        clearInterval(this.timerInterval);
        this.storage.removeItem('email_resend_code_timestamp');
      }
    }, 1000);
  }
}
