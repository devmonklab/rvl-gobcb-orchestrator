import { Component, inject, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { OtpType } from '@modules/core/enums/Enums';
import {
  InitSignUpPayload,
  SendOtp,
  VerifyOtp,
} from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-phone-verification-code',
  templateUrl: './phone-verification-code.component.html',
  styleUrls: ['./phone-verification-code.component.scss'],
  standalone: false,
})
export class PhoneVerificationCodeComponent implements OnInit {
  verificationForm: FormGroup;
  phone: string = '';
  resendTimer: number = 0; // Resend cooldown timer
  timerInterval: any;
  sentOtpCounter: number = 0;

  private readonly router: Router = inject(Router);
  private readonly identity: IdentityStoreService =
    inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly languageService = inject(LanguageService);

  initSignUpPayload: InitSignUpPayload = null;
  error: string = '';
  loading: boolean = false;

  ngOnInit(): void {
    this.identity.getInitNewUser().subscribe((initSignUpPayload) => {
      this.phone = initSignUpPayload?.phone ?? '';
      if (!this.phone) {
        this.phone = this.storage.getItem('rvl_init_register')?.phone ?? '';
        if (!this.phone) {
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

    const storedTimestamp = localStorage.getItem('phone_resend_code_timestamp');
    this.sentOtpCounter = +localStorage.getItem('phone_resend_code_otpcounter') || 0;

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

    this.identity
      .getLoaderState()
      .subscribe((loading) => (this.loading = loading));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.verificationForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });

    // this.identity.getErrorState().subscribe(error => this.error = error);
    // this.verificationForm?.valueChanges.subscribe((value) => {
    //   this.identity.clearErrorState();
    // });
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

  // Trigger verification process
  verifyCode(): void {
    if (this.isCodeComplete() && !this.loading) {
      const form = this.verificationForm.value;
      const code = form.code.join('');

      const verifyOtp: VerifyOtp = {
        type: OtpType.Phone,
        destination: this.phone,
        otp: code,
      };

      this.identity.verifyPhoneOtp(verifyOtp);
    }
  }

  resendCode(): void {
    if (this.resendTimer === 0 && this.sentOtpCounter < 3) {
      const sendOtp: SendOtp = {
        type: OtpType.Phone,
        destination: this.phone,
      };
      this.identity.sendMobileOtp(sendOtp);
      this.startResendTimer();
      this.sentOtpCounter++;
      this.storage.setItem(
        'phone_resend_code_otpcounter',
        this.sentOtpCounter.toString()
      );
      localStorage.setItem(
        'phone_resend_code_timestamp',
        Date.now().toString()
      );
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
        localStorage.removeItem('phone_resend_code_timestamp');
      }
    }, 1000);
  }
}
