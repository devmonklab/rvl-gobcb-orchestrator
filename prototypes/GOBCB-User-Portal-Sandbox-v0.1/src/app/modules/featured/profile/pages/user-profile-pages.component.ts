import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidationErrors,
  ValidatorFn,
  Validators,
  FormControl,
  FormGroupDirective,
  NgForm,
} from '@angular/forms';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { formatISO } from 'date-fns';
import { IsProfileCompleted } from '@modules/core/enums/Enums';
import { TranslateService } from '@ngx-translate/core';
import { ErrorStateMatcher } from '@angular/material/core';


class ShowOnValueOrDirtyErrorStateMatcher implements ErrorStateMatcher {
  isErrorState(control: FormControl | null, form: FormGroupDirective | NgForm | null): boolean {
    if (!control) return false;
    const isSubmitted = !!(form && form.submitted);
    return !!(control.invalid && (isSubmitted || control.dirty || control.touched || !!control.value));
  }
}

@Component({
  selector: 'app-user-profile-pages',
  templateUrl: './user-profile-pages.component.html',
  styleUrl: './user-profile-pages.component.scss',
  standalone: false,
})
export class UserProfilePagesComponent {

  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly translate: TranslateService = inject(TranslateService);

  personalInfoForm: FormGroup;
  passwordForm: FormGroup;
  passwordChangeSuccess: boolean = false;
  personalInfoError: boolean = false;
  userProfile: UserProfile;
  private previousVerificationType: string | null = null;
  success: string = '';
  error: string = '';
  loading: boolean = false;
  selectedVerificationId: string = '';
  isProfileCompleted = IsProfileCompleted;

  public inFlight = false;
  public submitSeq = 0;

  newPasswordErrorStateMatcher = new ShowOnValueOrDirtyErrorStateMatcher();
  confirmErrorStateMatcher = new ShowOnValueOrDirtyErrorStateMatcher();

  verificationTypes = [
    { value: 'nid', display: 'VERIFICATION_TYPES.NID' },
    { value: 'passport', display: 'VERIFICATION_TYPES.PASSPORT' },
  ];

  private readonly cognitoErrorKeyMap: Record<string, string> = {
    NotAuthorizedException: 'MESSAGES.INCORRECT_OLD_PASSWORD',
    InvalidPasswordException: 'MESSAGES.PASSWORD_PATTERN_ERROR',
    LimitExceededException: 'MESSAGES.RESET_PASSWORD_BLOCKED',
    TooManyRequestsException: 'MESSAGES.SERVICE_UNAVAILABLE',
    UserNotFoundException: 'MESSAGES.USER_NOT_FOUND',
    NetworkError: 'MESSAGES.NETWORK_ERROR',
    UnknownError: 'MESSAGES.SOMETHING_WRONG',
  };

  ngOnInit() {

    this.personalInfoForm = this.fb.group({
      fullName: ['', [Validators.required]],
      phoneNumber: ['', [Validators.required, Validators.pattern(/^[0-9+ ]+$/)]],
      email: ['', [Validators.required, Validators.email]],
      dob: ['', [Validators.required]],
      verification_type: [null, [Validators.required]],
      verification_id: [null, [Validators.required, this.verificationIdValidator()]],
      address: [null, [Validators.required]],
    });

    this.identity.getUserProfile().subscribe((profile: UserProfile) => {
      this.userProfile = profile;

      const isDummyDob = profile?.user_data?.dob === '1900-01-01';
      const isDummyAddress = profile?.user_data?.address === 'n/a';
      const isDummyVerificationType = profile?.user_data?.nonsensitive_data?.verification?.verification_type === 'mobile';
      const isDummyVerificationId = profile?.user_data?.nonsensitive_data?.verification?.verification_id === '0123456789';
      const isProfileNotCompleted = profile?.user_data.isProfileCompleted === this.isProfileCompleted.False;

      this.personalInfoForm.patchValue({
        fullName: profile?.user_data?.name || '',
        phoneNumber: profile?.user_data?.phone || '',
        email: profile?.user_data?.email || '',
        dob:
          profile?.user_data.isProfileCompleted === this.isProfileCompleted.True
            ? profile?.user_data?.dob
            : (isProfileNotCompleted && isDummyDob ? '' : profile?.user_data?.dob || ''),
        verification_type:
          profile?.user_data.isProfileCompleted === this.isProfileCompleted.True
            ? profile?.user_data?.nonsensitive_data?.verification?.verification_type
            : (isProfileNotCompleted && isDummyVerificationType && isDummyVerificationId ? null : profile?.user_data?.nonsensitive_data?.verification?.verification_type || null),
        verification_id:
          profile?.user_data.isProfileCompleted === this.isProfileCompleted.True
            ? profile?.user_data?.nonsensitive_data?.verification?.verification_id
            : (isProfileNotCompleted && isDummyVerificationId ? null : profile?.user_data?.nonsensitive_data?.verification?.verification_id || null),
        address:
          profile?.user_data.isProfileCompleted === this.isProfileCompleted.True
            ? profile?.user_data?.address
            : (isProfileNotCompleted && isDummyAddress ? null : profile?.user_data?.address || null),
      });

        this.previousVerificationType = this.personalInfoForm.get('verification_type')?.value;

        // Clear validators for SSO users since these fields are hidden
        if (profile?.user_data?.sso_provider === 'oneid') {
          ['dob', 'verification_type', 'verification_id', 'address'].forEach(field => {
            const control = this.personalInfoForm.get(field);
            control?.clearValidators();
            control?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
          });
        }
      }
    );

    this.passwordForm = this.fb.group(
      {
        oldPassword: ['', [Validators.required]],
        newPassword: [
          '',
          [
            Validators.required,
            Validators.minLength(8),
            Validators.pattern(/^(?=.*\d)(?=.*[@$!%*?&#])(?=.*[a-z])(?=.*[A-Z])[^\s]{8,}$/),
          ],
        ],
        confirmPassword: ['', [Validators.required]],
      },
      { validators: [this.passwordsMatchValidator, this.allFieldsIdenticalValidator] }
    );

    this.passwordForm.get('newPassword')?.valueChanges.subscribe(() => {
      this.passwordForm.get('confirmPassword')?.updateValueAndValidity({ onlySelf: true });
    });
    this.passwordForm.get('confirmPassword')?.valueChanges.subscribe(() => {
      const c = this.passwordForm.get('confirmPassword');
      if (c && !c.dirty) c.markAsDirty({ onlySelf: true });
    });

    this.identity.getLoaderState().subscribe((loading) => (this.loading = loading));
    this.identity.getSuccessState().subscribe((success) => (this.success = success));
    this.identity.getErrorState().subscribe((error) => (this.error = error));
  }

  ngAfterViewInit(): void {
    if (!this.userProfile) return;

    if (this.userProfile.user_data.isProfileCompleted === this.isProfileCompleted.True) {
      const verificationTypeControl = this.personalInfoForm.get('verification_type');
      const verificationIdControl = this.personalInfoForm.get('verification_id');

      verificationTypeControl?.clearValidators();
      verificationIdControl?.clearValidators();

      verificationTypeControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
      verificationIdControl?.updateValueAndValidity({ onlySelf: true, emitEvent: false });
    }
  }

  onFocus() {
    if (this.userProfile.user_data.isProfileCompleted === this.isProfileCompleted.True) return;
    if (
      this.personalInfoForm.get('verification_id')!.value ===
      this.userProfile?.user_data?.nonsensitive_data?.verification?.verification_id
    ) {
      this.personalInfoForm.patchValue({ verification_id: '' });
    }
  }

  onBlur() {
    if (this.userProfile.user_data.isProfileCompleted === this.isProfileCompleted.True) return;
    const verificationIdControl = this.personalInfoForm.get('verification_id');
    const currentVerificationType = this.personalInfoForm.get('verification_type')?.value;

    if (currentVerificationType !== this.previousVerificationType) {
      return;
    }

    if (verificationIdControl?.value?.trim() === '') {
      verificationIdControl.patchValue(
        this.userProfile?.user_data?.nonsensitive_data?.verification?.verification_id
      );
      verificationIdControl.markAsPristine();
      verificationIdControl.markAsUntouched();
    }
  }

  onSelectionChange(selectedVerificationId: string) {
    this.selectedVerificationId = selectedVerificationId;
    this.personalInfoForm.get('verification_id')?.setValue('');
  }

  getMinAge(): string {
    const birthDate = new Date();
    birthDate.setFullYear(birthDate.getFullYear() - 12);
    return formatISO(new Date(birthDate)) ?? '';
  }

  verificationIdValidator(): ValidatorFn {
    return (control: AbstractControl): ValidationErrors | null => {
      const verificationType = this.personalInfoForm?.get('verification_type')?.value;
      const value = control.value;

      if (!verificationType || !value) {
        return null;
      }

      if (verificationType === 'nid') {
        const isValidNid =
          /^\d+$/.test(value) && (value.length === 10 || value.length === 13 || value.length === 17);
        return isValidNid ? null : { invalidNid: true };
      }

      if (verificationType === 'passport') {
        const isValidPassport = /^[a-zA-Z0-9]+$/.test(value);
        return isValidPassport ? null : { invalidPassport: true };
      }

      return null;
    };
  }

  onPersonalInfoSubmit(): void {
    if (this.personalInfoForm.valid) {
      const value = this.personalInfoForm.value;

      const date = new Date(value.dob);

      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      const formattedDate = `${year}-${month}-${day}`;

      const filteredValue = {
        verification_type: value.verification_type,
        verification_id: value.verification_id,
        address: value.address,
        dob: formattedDate,
      };

      this.identity.updateUserProfile(filteredValue);

      setTimeout(() => {
        this.success = '';
        this.identity.clearErrorState();
      }, 10000);
    }
  }

  private passwordsMatchValidator: ValidatorFn = (form: AbstractControl): null => {
    const passwordControl = form.get('newPassword');
    const confirmPasswordControl = form.get('confirmPassword');

    if (passwordControl && confirmPasswordControl) {
      const password = passwordControl.value;
      const confirmPassword = confirmPasswordControl.value;

      const passwordValid = passwordControl.valid;
      const currentErrors = { ...(confirmPasswordControl.errors || {}) };
      delete (currentErrors as any)['passwordsMismatch'];

      if (passwordValid && confirmPassword && password !== confirmPassword) {
        confirmPasswordControl.setErrors({ ...currentErrors, passwordsMismatch: true });
      } else {
        const nextErrors = Object.keys(currentErrors).length ? currentErrors : null;
        confirmPasswordControl.setErrors(nextErrors);
      }
    }

    return null;
  };

  allFieldsIdenticalValidator(group: FormGroup): ValidationErrors | null {
    const oldPassword = group.get('oldPassword')?.value;
    const newPassword = group.get('newPassword')?.value;
    const confirmPassword = group.get('confirmPassword')?.value;

    return oldPassword && oldPassword === newPassword && newPassword === confirmPassword
      ? { allFieldsIdentical: true }
      : null;
  }

  async onPasswordSubmit() {
    if (this.passwordForm.invalid) return;

    const { oldPassword, newPassword, confirmPassword } = this.passwordForm.value;

    if (newPassword !== confirmPassword) {
      this.passwordForm.setErrors({ passwordMismatch: true });
      this.passwordForm.get('confirmPassword')?.markAsDirty();
      this.passwordForm.get('confirmPassword')?.markAsTouched();
      return;
    }

    if (this.inFlight) return;
    this.inFlight = true;
    const seq = ++this.submitSeq;

    this.error = '';
    this.success = '';

    try {
      await this.cognitoService.changePassword(oldPassword, newPassword);

      if (seq !== this.submitSeq) return;

      this.success = 'MESSAGES.PASSWORD_CHANGE_SUCCESS';
      this.passwordChangeSuccess = true;
      this.passwordForm.markAsPristine();
      this.passwordForm.markAsUntouched();
      this.passwordForm.updateValueAndValidity({ onlySelf: false, emitEvent: false });

      setTimeout(() => {
        if (seq === this.submitSeq) {
          this.passwordChangeSuccess = false;
          this.success = '';
        }
      }, 7000);
    } catch (err: any) {
      if (seq !== this.submitSeq) return;

      const key = this.mapCognitoErrorToKey(err);
      this.error = key;

      setTimeout(() => {
        if (seq === this.submitSeq) {
          this.error = '';
        }
      }, 7000);
    } finally {
      if (seq === this.submitSeq) {
        this.inFlight = false;
      }
    }
  }

  private mapCognitoErrorToKey(err: any): string {
    const code = err?.code || err?.name || '';
    if (code && this.cognitoErrorKeyMap[code]) {
      return this.cognitoErrorKeyMap[code];
    }

    const message: string = (err?.message || '').toLowerCase();
    if (message.includes('incorrect') && message.includes('password')) {
      return 'MESSAGES.INCORRECT_OLD_PASSWORD';
    }
    if (message.includes('password') && message.includes('invalid')) {
      return 'MESSAGES.PASSWORD_PATTERN_ERROR';
    }
    if (message.includes('network')) {
      return 'MESSAGES.NETWORK_ERROR';
    }
    return this.cognitoErrorKeyMap['UnknownError'];
  }

  hideOldPassword = true;
  hideNewPassword = true;
  hideConfirmPassword = true;

  toggleOldPasswordVisibility(event: Event) {
    event.preventDefault();
    this.hideOldPassword = !this.hideOldPassword;
  }

  toggleNewPasswordVisibility(event: Event) {
    event.preventDefault();
    this.hideNewPassword = !this.hideNewPassword;
  }

  toggleConfirmPasswordVisibility(event: Event) {
    event.preventDefault();
    this.hideConfirmPassword = !this.hideConfirmPassword;
  }

  get Newpassword() {
    return this.passwordForm.get('newPassword');
  }

  get Oldpassword() {
    return this.passwordForm.get('oldPassword');
  }

  get confirmPassword() {
    return this.passwordForm.get('confirmPassword');
  }

  ngOnDestroy() {}
}