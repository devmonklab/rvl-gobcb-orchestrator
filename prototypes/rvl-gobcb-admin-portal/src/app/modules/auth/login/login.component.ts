import { Component, ViewChild } from '@angular/core';
import { FormArray, FormBuilder, FormControl, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CognitoService } from '../../../core/services/cognito.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CountdownComponent, CountdownEvent } from 'ngx-countdown';
import { EventService } from '../../../features/events/services/event.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
})

export class LoginComponent {

  loginForm: FormGroup;
  //otpForm: FormGroup;
  passwordVisible: boolean = false;
  onFocus: boolean = false;
  isMFARequired: boolean = false;
  isPasswordRequired: boolean = false;
  mfaResponse: any;
  otpStep: boolean = false;
  errorMessage: string | null = null;
  isLoading: boolean = false;
  showForgotPasswordDialog = false;
  isOtpResendAllowed: boolean = false;
  leftTime: number = 2 * 60;
  countdownVisible: boolean = false;
  @ViewChild('countdown', { static: false }) countdown!: CountdownComponent;

  constructor(
    private readonly fb: FormBuilder,
    private readonly router: Router,
    private readonly cognitoService: CognitoService,
    private readonly messageService: MessageService,
    private readonly confirmationService: ConfirmationService,
    private readonly eventService: EventService
  ) {
    this.loginForm = this.fb.group({
      phone: [null, [Validators.required, Validators.pattern(/^\d{10}$/)]],
      password: [null],
      otp: [null]
    });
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
    this.loginForm.get(controlName)?.setValue(cleanedData);
  }

  get otpControls() {
    return (this.loginForm.get('otp') as FormArray).controls as FormControl[];
  }

  get isOtpLengthValid(): boolean {
    const otp = (this.loginForm.value.otp as string[]).join('');
    return otp.length === 6;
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

  onLogin() {
    if (this.loginForm.valid) {
      this.errorMessage = null;
      this.isLoading = true;
      const phone = '+880' + this.loginForm.controls['phone'].value;
      const password = this.loginForm.controls['password'].value;
      this.cognitoService.signIn({ email: phone, password: password }).then((response) => {
        this.messageService.add({ severity: 'success', summary: 'Success', detail: 'Login successful' });
        this.cognitoService.getCurrentUserRoles().then((role: string) => {
        const allowedRoles = ['admin', 'ticket_manager', 'ticket_operator'];

          if (allowedRoles.includes(role)) {
            this.eventService.setSignedCookie();
          }
          // Role priority based on menu component logic
          if (role.includes('admin')) {
            this.router.navigate(['/program-management']);
          } else if (role.includes('customer_support')) {
            this.router.navigate(['/home']);
          } else if (role.includes('event_manager') && role.includes('ticket_manager')) {
            this.router.navigate(['/program-management']);
          } else if (role.includes('ticket_manager')) {
            this.router.navigate(['/home']);
          } else if (role.includes('ticket_operator')) {
            this.router.navigate(['/home']);
          } else if (role.includes('event_manager')) {
            this.router.navigate(['/program-management']);
          } else {
            this.router.navigate(['/home']);
          }
        });
        //this.router.navigate(['/']);
        //this.router.navigate(['/program-management']);
      }).catch((error) => {
        const customMessage = this.getCognitoErrorMessage(error.code, 'Failed to process the request. Please try again.');
        this.messageService.add({ severity: 'error', summary: 'Error', detail: customMessage });
        this.errorMessage = customMessage;
      });

    } else {
      this.errorMessage = 'Please fill out the form correctly.';
    }
  }

  verify() {
    if (!this.isMFARequired && !this.isPasswordRequired) {
      this.sendOtp();
    }
    else {
      this.confirmMFA();
    }
  }

  // SANDBOX-ONLY: demo quick-fill. Runs the real steps with the demo credentials:
  // the phone of the chosen demo account, then the OTP, then the password.
  useDemoStep(value: string) {
    if (!this.isMFARequired && !this.isPasswordRequired) {
      this.loginForm.get('phone')?.setValue(value);
      this.sendOtp();
    } else if (!this.isPasswordRequired) {
      this.loginForm.get('otp')?.setValue(value);
      this.confirmMFA();
    } else {
      this.loginForm.get('password')?.setValue(value);
      this.onLogin();
    }
  }

  sendOtp() {
    this.loginForm.get('otp')?.clearValidators();
    this.loginForm.get('otp')?.updateValueAndValidity();
    if (this.loginForm.get('phone')?.invalid) {
      //console.warn("Form is invalid. Aborting OTP send.");
      return;
    }
    //if (this.loginForm.invalid) return;

    this.cognitoService.sendLoginOtp(this.loginForm.value.phone).subscribe({
      next: (response: any) => {
        if (response.status_message == 'otp_generated_and_enqueued_successfully') {
          this.isMFARequired = true;
          this.countdownVisible = true;
          this.isOtpResendAllowed = false;
          this.loginForm.patchValue({
            otp: null
          });
          this.loginForm.get('otp')?.setValidators([Validators.required, Validators.minLength(6)]);
          this.loginForm.get('otp')?.updateValueAndValidity();
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'OTP has been successfully sent to your phone.' });
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Something went wrong. Please try again.' });
        }
      },
      error: (err: any) => {
        if (err?.error?.status_message == 'user_not_found') {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'User not found.' });
        }
        else {
          this.messageService.add({ severity: 'error', summary: 'Error', detail: err?.error?.title ?? 'Something went wrong. Please try again.' });
        }
      }
    });
  }

  togglePasswordVisibility() {
    this.passwordVisible = !this.passwordVisible;
  }

  onForgotPassword() {
    this.showForgotPasswordDialog = true;
  }

  confirmMFA() {
    if (this.loginForm.invalid) return;

    this.cognitoService.verifyLoginOTP(this.loginForm.value.otp, this.loginForm.value.phone).subscribe({
      next: (response: any) => {
        if (response.status_message == 'sms_otp_verified_successfully') {
          this.messageService.add({ severity: 'success', summary: 'Success', detail: 'OTP has been successfully validated.' });
          this.isMFARequired = false;
          this.isPasswordRequired = true;
          this.loginForm.get('otp')?.clearValidators();
          this.loginForm.get('otp')?.updateValueAndValidity();
          this.loginForm.get('password')?.setValidators([Validators.required]);
          this.loginForm.get('password')?.updateValueAndValidity();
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

  onCodeCompleted(code: string) {

  }

  onCodeChanged(code: string) {
    this.loginForm.patchValue({
      otp: code
    });
  }

  onInput(event: Event, index: number): void {
    const target = event.target as HTMLInputElement;
    if (target.value.length === 1 && index < this.otpControls.length - 1) {
      const nextInput = target.nextElementSibling as HTMLInputElement;
      nextInput?.focus();
    }
  }

  onBackspace(event: KeyboardEvent, index: number): void {
    const target = event.target as HTMLInputElement;
    if (event.key === 'Backspace' && !target.value && index > 0) {
      const prevInput = target.previousElementSibling as HTMLInputElement;
      prevInput?.focus();
    }
  }

  handleEvent(e: CountdownEvent) {
    if (e.action == 'done') {
      this.isOtpResendAllowed = true;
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

  resetAuthenticationState() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel?',
      header: 'Confirmation',
      icon: 'pi pi-info-circle',
      acceptButtonStyleClass: "p-button-danger p-button-text",
      rejectButtonStyleClass: "p-button-text p-button-text",
      acceptIcon: "none",
      rejectIcon: "none",

      accept: () => {
        this.isMFARequired = false;
        const phone = this.loginForm.value.phone;
        this.isPasswordRequired = false;

        this.loginForm.get('otp')?.clearValidators();
        this.loginForm.get('otp')?.updateValueAndValidity();
        this.loginForm.reset();
        this.loginForm.patchValue({ phone });
      },
      reject: () => {
      }
    });
  }

  resendOtp() {
    const phone = this.loginForm.value.phone;
    if (!phone || phone.trim().length !== 10) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Phone',
        detail: 'Phone number is missing or invalid. Cannot resend OTP.'
      });
      return;
    }
    this.loginForm.get('phone')?.setValue(phone);
    this.sendOtp();
    this.countdownVisible = false;
    setTimeout(() => {
      this.countdownVisible = true;
    });
  }

}
