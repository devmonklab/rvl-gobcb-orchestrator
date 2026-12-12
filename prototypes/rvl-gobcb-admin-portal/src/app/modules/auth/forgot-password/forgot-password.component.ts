import { Component, ViewChild } from '@angular/core';
import { AbstractControl, FormBuilder, FormGroup, ValidationErrors, Validators } from '@angular/forms';
import { confirmPasswordValidator } from '../../../shared/validators/confirm-password.validator';
import { CognitoService } from '../../../core/services/cognito.service';
import { MessageService } from 'primeng/api';
import { CodeInputComponent } from 'angular-code-input';
import { CountdownComponent, CountdownEvent } from 'ngx-countdown';
import { Router } from '@angular/router';

@Component({
  selector: 'app-forgot-password',
  standalone: false,
  templateUrl: './forgot-password.component.html',
  styleUrl: './forgot-password.component.scss'
})
export class ForgotPasswordComponent {
  toggleForgotPassword: boolean = true;
  forgotPasswordForm: FormGroup;
  phoneNumberForm: FormGroup;
  @ViewChild('codeInput') codeInput !: CodeInputComponent;
  isOtpResendAllowed: boolean = false;
  leftTime: any;
  isMFARequired: boolean = false;
  isPasswordRequired: boolean = false;
  errorMessage: string | null = null;
  userId: string = '';
  @ViewChild('countdown', { static: false }) countdown!: CountdownComponent;


  constructor(
    private readonly fb: FormBuilder,
    private readonly cognitoService: CognitoService,
    private readonly messageService: MessageService,
    private readonly router: Router
  ) {
    this.phoneNumberForm = this.fb.group({
      phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
      code: [''],
      password: [''],
      confirmPassword: [''],
    });

    this.forgotPasswordForm = this.fb.group({

    },
      { validators: confirmPasswordValidator }
    );
  }

  ngOnInit() {
    this.leftTime = 120;
  }

  allowOnlyNumbers(event: KeyboardEvent): void {
    const charCode = event.key.charCodeAt(0);
    if (
      event.key === 'Backspace' ||
      event.key === 'Tab' ||
      event.key === 'ArrowLeft' ||
      event.key === 'ArrowRight'
    ) {
      return;
    }
    if (charCode < 48 || charCode > 57) {
      event.preventDefault();
    }
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    const allowedKeys = [
      'Backspace',
      'ArrowLeft',
      'ArrowRight',
      'Tab',
      'Delete',
    ];
    const controlKeys = ['c', 'v', 'a'];
    const input = event.target as HTMLInputElement;
    const cursorPosition = input.selectionStart || 0;
    const isFirstPosition = cursorPosition === 0;
    const isNumberKey = /^\d$/.test(event.key);

    const isCopyPaste =
      event.ctrlKey && controlKeys.includes(event.key.toLowerCase());

    if (
      (!allowedKeys.includes(event.key) && !isNumberKey && !isCopyPaste) ||
      (event.key === '0' && isFirstPosition)
    ) {
      event.preventDefault();
    }
  }

  onPhonePaste(event: ClipboardEvent): void {
    const pastedData = event.clipboardData?.getData('text') || '';
    const input = event.target as HTMLInputElement;

    const invalidPrefixes = ['+', '880', '80', '0'];

    let cleanedData = pastedData;
    for (const prefix of invalidPrefixes) {
      if (cleanedData.startsWith(prefix)) {
        cleanedData = cleanedData.slice(prefix.length);
      }
    }

    if (!/^\d+$/.test(cleanedData)) {
      event.preventDefault();
      return;
    }

    if (cleanedData.length !== 10) {
      event.preventDefault();
      return;
    }

    event.preventDefault();
    const controlName = 'phone';
    this.phoneNumberForm.get(controlName)?.setValue(cleanedData);
  }


  sentOtp() {
    this.cognitoService
      .sendLoginOtp(this.phoneNumberForm.value.phone).subscribe({
        next: (res: any) => {
          if (res.status_message == 'otp_generated_and_enqueued_successfully') {
            this.isMFARequired = true;
            this.isOtpResendAllowed = false;
            this.phoneNumberForm.patchValue({
              code: null
            });
            this.phoneNumberForm.get('code')?.setValidators([Validators.required, Validators.minLength(6)]);
            this.phoneNumberForm.get('code')?.updateValueAndValidity();
            this.messageService.add({ severity: 'success', summary: 'Success', detail: 'OTP has been successfully sent to your phone.' });
          }
          else {
            this.messageService.add({
              severity: 'warn',
              summary: 'Warning',
              detail: 'The phone number you entered was not found. Please check and try again.',
            });
          }
        },
        error: (err) => {
          let errorMessage = 'An unexpected error occurred. Please try again.';
          if(err?.error?.status_message ) {
            errorMessage = this.formatStatusMessage(err?.error?.status_message);
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: errorMessage ,
          });
        }
      });
  }

  formatStatusMessage(message: string): string {
    return message
      .split('_')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  }

  reSentOtp() {
    this.cognitoService
      .forgotPassword(this.phoneNumberForm.value.phone)
      .then((message) => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'The OTP has been successfully sent to your email.',
        });
        this.isOtpResendAllowed = !this.isOtpResendAllowed;
        this.codeInput.reset();
      })
      .catch((error) => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: error.err?.title || 'An error occurred while sending the OTP. Please try again.',
        });
      });
  }

  submitNewPassword() {
    const password = this.phoneNumberForm.value.password;
    if (!this.userId || !password) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'User ID and password are required.',
      });
      return;
    }
    const payload = { userId: this.userId, password };

    this.cognitoService.submitPassword(payload)
      .subscribe({
        next: () => {
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Your password has been successfully updated.',
          });
          setTimeout(() => {
            this.router.navigate(['/auth/login']);
          }, 2000);
        },
        error: (error) => {
          let errorMessage = 'An unexpected error occurred. Please try again.';
          if (typeof error === 'string') {
            errorMessage = error;
          } else if (error?.error?.title) {
            errorMessage = error.error.title;
          } else if (error?.title) {
            errorMessage = error.title;
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: errorMessage,
          });
        }
      });
  }


  confirmMFA() {
    if (this.phoneNumberForm.value.code == null || this.phoneNumberForm.value.phone == null) return;

    this.cognitoService.verifyLoginOTP(this.phoneNumberForm.value.code, this.phoneNumberForm.value.phone).subscribe({
      next: (response: any) => {
        if (response.status_message == 'sms_otp_verified_successfully') {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'OTP has been successfully validated.' });
          this.isMFARequired = false;
          this.isPasswordRequired = true;
          this.phoneNumberForm.get('code')?.clearValidators();
          this.phoneNumberForm.get('code')?.updateValueAndValidity();
          this.phoneNumberForm.get('password')?.setValidators([Validators.required,Validators.minLength(8),
            Validators.pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*[0-9])(?=.*[!@#$%^&*])/)]);
          this.phoneNumberForm.get('password')?.valueChanges.subscribe(() => {
            this.phoneNumberForm.get('confirmPassword')?.updateValueAndValidity();
          });
          this.phoneNumberForm.get('confirmPassword')?.setValidators([Validators.required, this.matchPasswords.bind(this)]);
          this.phoneNumberForm.get('confirmPassword')?.updateValueAndValidity();
          this.userId = response.user_id;
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Something went wrong. Please try again.' });
        }
      },
      error: (err) => {
        if (err?.error?.status_message == 'invalid_otp') {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Please enter the valid OTP.' });
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Something went wrong. Please try again.' });
        }
      }
    });
  }

  matchPasswords(control: AbstractControl): ValidationErrors | null {
    const password = this.phoneNumberForm.get('password')?.value;
    const confirmPassword = control.value;
    return password === confirmPassword ? null : { passwordMismatch: true };
  }

  verify() {
    if (!this.isMFARequired && !this.isPasswordRequired) {
      this.sentOtp();
    }
    else {
      this.confirmMFA();
    }
  }

  onCodeChanged(code: string) {
    this.phoneNumberForm.patchValue({
      otp: code
    });
  }

  onCodeCompleted(code: string) {
    this.phoneNumberForm.patchValue({
      code: code
    });
  }

  handleEvent(e: CountdownEvent) {

    if (e.action == 'done') {
      this.isOtpResendAllowed = true;
    }
  }

  clearForm() {
    this.phoneNumberForm.reset();
  }

  preventSpace(event: KeyboardEvent): void {
    if (event.key === ' ') {
      event.preventDefault();
    }
  }

  getCognitoErrorMessage(errorCode: string, defaultMessage: string = 'An unexpected error occurred. Please try again.'): string {
    switch (errorCode) {
      case 'CodeMismatchException':
        return 'The OTP you entered is incorrect.';
      case 'ExpiredCodeException':
        return 'The OTP has expired. Please request a new OTP.';
      case 'LimitExceededException':
        return 'Attempt limit exceeded. Please try again later.';
      case 'UserNotFoundException':
        return 'The user does not exist. Please check your phone number.';
      case 'InvalidParameterException':
        return 'Input parameters are invalid.';
      case 'NotAuthorizedException':
        return 'Incorrect username or password.';
      case 'UserNotConfirmedException':
        return 'User is not confirmed. Please confirm your account.';
      case 'InvalidPasswordException':
        return 'The password does not meet the required policy. Please ensure it has the correct length, special characters, and other criteria.';
      default:
        return defaultMessage;
    }
  }

}
