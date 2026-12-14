import { Component, inject, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { SignUpPayload } from '@modules/core/models/user-auth';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { UtilityService } from '@modules/shared/services/utility.service';
import { LanguageService } from '@modules/shared/services/language.service';

@Component({
  selector: 'app-set-password',
  templateUrl: './set-password.component.html',
  styleUrls: ['./set-password.component.scss'],
  standalone: false,
})
export class SetPasswordComponent implements OnInit {
  passwordForm: FormGroup;
  hidePassword = true;
  hideConfirmPassword = true;

  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly router: Router = inject(Router);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly languageService = inject(LanguageService);

  userid: string = '';
  error: string = '';
  loading: boolean = false;

  ngOnInit(): void {
    this.passwordForm = this.fb.group(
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
    this.identity.getErrorState().subscribe((error) => 
      {
        this.error = error
      });
    this.passwordForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });

    this.identity.getInitUserId().subscribe((userid) => {
      this.userid = userid ?? '';
      if (!this.userid) {
        this.userid = this.storage.getItem('rvl_init_id') ?? '';
        if (!this.userid) {
          const currentLang = this.languageService.getCurrentLanguage();
          this.router.navigate(['/', currentLang, 'auth', 'register']);
        }
      }
    });

    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.passwordForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
    });

    this.passwordForm.get('password')?.valueChanges.subscribe(() => {
      const confirmPasswordControl = this.passwordForm.get('confirmPassword');
      if (confirmPasswordControl?.value) {
        confirmPasswordControl.updateValueAndValidity();
      }
    });

    this.passwordForm.get('confirmPassword')?.valueChanges.subscribe(() => {
      const confirmPasswordControl = this.passwordForm.get('confirmPassword');
      if (confirmPasswordControl && !confirmPasswordControl.dirty) {
        confirmPasswordControl.markAsDirty();
      }
    });
  }

  onPasswordKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onConfirmPasswordKeyDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }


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
    if (this.passwordForm.valid && this.userid && !this.loading) {
      const passwordForm = this.passwordForm.value;
      const singUp: SignUpPayload = {
        user_id: this.userid,
        password: passwordForm.confirmPassword,
      };
      this.identity.signUp(singUp);
    }
  }

  // Convenience getter for form controls
  get password() {
    return this.passwordForm.get('password');
  }

  get confirmPassword() {
    return this.passwordForm.get('confirmPassword');
  }
}
