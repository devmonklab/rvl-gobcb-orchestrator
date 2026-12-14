import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { StorageService } from '@modules/core/services/storage.service';
import { AnalyticsService } from '@modules/shared/services/analytics.service';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { UtilityService } from '@modules/shared/services/utility.service';
import { noLeadingSpaceValidator } from '@modules/shared/validators/no-leading-space-validator';
import { NavigationService } from '@modules/shared/services/navigation.service';
import { CommonStoreService } from '@modules/core/modules/common/store/common-store.service';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-user-login',
  templateUrl: './user-login.component.html',
  styleUrls: ['./user-login.component.scss'],
  standalone: false,
})
export class UserLoginComponent implements OnInit, OnDestroy {
  loginForm: FormGroup;
  showPassword = false;
  isMFARequired = false;
  mfaResponse: any;
  loading: boolean = false;
  oneIdLoginLoading: boolean = false;
  currentLang: string = 'en';
  poweredByImageUrl: string = '';
  loginError = false;
  loginErrorMessage = '';
  private ssoPopup: Window | null = null;
  private readonly fb: FormBuilder = inject(FormBuilder);
  private readonly router: Router = inject(Router);
  private readonly cognitoService: CognitoService = inject(CognitoService);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly storage: StorageService = inject(StorageService);
  private readonly utility: UtilityService = inject(UtilityService);
  private readonly analytics: AnalyticsService = inject(AnalyticsService);
  private readonly navigationService = inject(NavigationService);
  private readonly commonStoreService = inject(CommonStoreService);
  private destroy$ = new Subject<void>();

  error: string = '';
  success: string = '';

  ngOnInit(): void {
    const isPopup = window.name === 'OneID Login';
    const urlParams = new URLSearchParams(window.location.search);
    const ssoInit = urlParams.get('sso_init');
    const code = urlParams.get('code');

    if (isPopup && ssoInit) {
      // show a simple spinner instead of plain text while we redirect
      document.body.innerHTML = `
        <div style="display:flex;justify-content:center;align-items:center;height:100vh;">
          <div style="border:8px solid #f3f3f3;border-top:8px solid #333;border-radius:50%;width:60px;height:60px;animation:spin 1s linear infinite;"></div>
        </div>
        <style>@keyframes spin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}</style>
      `;
      this.initiatePKCEFlow(ssoInit);
      return;
    }

    if (isPopup && code) {
      document.body.innerHTML = `
        <div style="display:flex;justify-content:center;align-items:center;height:100vh;">
          <div style="border:8px solid #f3f3f3;border-top:8px solid #333;border-radius:50%;width:60px;height:60px;animation:spin 1s linear infinite;"></div>
        </div>
        <style>@keyframes spin{0%{transform:rotate(0deg);}100%{transform:rotate(360deg);}}</style>
      `;
      this.handlePopupCallback(code);
      return;
    }

    this.currentLang = this.navigationService.getCurrentLanguage();

    this.storage.removeItem('pass_reset_resend_code_otpcounter');
    this.storage.removeItem('pass_reset_code_timestamp');
    this.loginForm = this.fb.group({
      phone: [
        '',
        [
          Validators.required,
          Validators.pattern(/^[1-9][0-9]{9}$/),
          Validators.maxLength(10),
          Validators.minLength(10),
          noLeadingSpaceValidator()
        ],
      ],
      password: ['', [Validators.required, noLeadingSpaceValidator()]],
    });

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

    this.identity.getErrorState().subscribe((error) => (this.error = error));
    this.identity.getSuccessState().subscribe((success) => (this.success = success));
    this.loginForm?.valueChanges.subscribe((value) => {
      this.identity.clearErrorState();
      this.identity.clearSuccessState();
      if (this.loginError) {
        this.loginError = false;
      }
    });

    this.handleOAuthCallback();

    // Listen for messages from SSO popup
    this.setupPopupListener();
  }

  private handleOAuthCallback(): void {
    const urlParams = new URLSearchParams(window.location.search);
    const code = urlParams.get('code');

    if (code) {
      this.oneIdLoginLoading = true;
      this.storage.setItem('sso_login', 'true');

      setTimeout(() => {
        this.cognitoService.handleAuthCallback()
          .then(() => {
            this.identity.fetchUserProfile();

            this.identity.getUserProfile().subscribe(userData => {
              if (userData?.user_data?.user_id) {
                this.analytics.logLogin(userData?.user_data?.user_id);
                this.storage.removeItem('sso_login');
                window.history.replaceState({}, document.title, window.location.pathname);
                const returnUrl = localStorage.getItem('sso_return_url');
                if (returnUrl) {
                  localStorage.removeItem('sso_return_url');
                  this.router.navigateByUrl(returnUrl);
                } else {
                  this.navigationService.navigate([]);
                }
              }
            });
          })
          .catch(() => {
            this.storage.removeItem('sso_login');
            this.oneIdLoginLoading = false;
            this.loginError = true;
            this.loginErrorMessage = 'Authentication failed. Please try again.';
          });
      }, 2000);
    }
  }

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }

  onPasswordDown(event: KeyboardEvent): void {
    this.utility.noLeadingSpaceKeyDown(event);
  }

  onPhoneKeyDown(event: KeyboardEvent): void {
    this.utility.onPhoneNumberKeyDown(event);
  }

  onPhonePaste(event: ClipboardEvent): void {
    const cleanedData = this.utility.onPhoneNumberPaste(event);
    const controlName = 'phone';
    this.loginForm.get(controlName)?.setValue(cleanedData);
  }

  togglePasswordVisibility(): void {
    event.preventDefault();
    this.showPassword = !this.showPassword;
  }

  onSubmit(): void {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    const { phone, password } = this.loginForm.value;
    const formattedPhone = `+880${phone}`;
    this.loading = true

    this.cognitoService
      .signIn({ email: formattedPhone, password })
      .then((response) => {
        if (response.challengeName === 'SMS_MFA') {
          this.isMFARequired = true;
          this.mfaResponse = response;
        } else {
          // Set auth flag in storage for regular login
          this.storage.setItem('rvl_cognito_auth', 'true');

          this.identity.fetchUserProfile();
          this.identity.getUserProfile().subscribe(user => {
            if(user?.user_data?.user_id)
              this.analytics.logLogin(user?.user_data?.user_id)
          })

          const returnUrl = sessionStorage.getItem('returnUrl');
          if (returnUrl) {
            sessionStorage.removeItem('returnUrl');
            this.router.navigateByUrl(returnUrl);
          } else {
            this.navigationService.navigate([]);
          }
        }
         this.loading = false

      })
      .catch((error) => {
        this.loading = false
        this.loginError = true;
        this.loginErrorMessage = error.message
      });
  }

  onSSOLogin(): void {
    this.storage.setItem('sso_login', 'true');
    this.oneIdLoginLoading = true;

    try {
      // Launch the popup to our own login route first with sso_init so the
      // popup can generate/store the PKCE verifier before redirecting to the OP.
      // We still request a fresh login at the OP by later appending prompt=login
      // when building the provider URL inside initiatePKCEFlow().
      const currentPath = window.location.pathname;
      const oauthUrl = `${window.location.origin}${currentPath}?sso_init=oneid`;

      // Open popup window
      const width = 500;
      const height = 700;
      const left = window.screenX + (window.outerWidth - width) / 2;
      const top = window.screenY + (window.outerHeight - height) / 2;

      this.ssoPopup = window.open(
        oauthUrl,
        'OneID Login',
        `width=${width},height=${height},left=${left},top=${top},toolbar=no,menubar=no,scrollbars=yes,resizable=yes`
      );

      // Check if popup was blocked
      if (!this.ssoPopup || this.ssoPopup.closed) {
        this.oneIdLoginLoading = false;
        this.storage.removeItem('sso_login');
        this.loginError = true;
        this.loginErrorMessage = 'Popup was blocked. Please allow popups for this site and try again.';
        return;
      }

      // Popup opened successfully, stop the loading spinner after a brief delay
      setTimeout(() => {
        this.oneIdLoginLoading = false;
      }, 500);

      // Monitor popup - check for auth completion via storage or popup close
      const popupCheck = setInterval(() => {
        // Check if SSO auth completed via storage flag (set by popup)
        if (this.storage.getItem('sso_auth_complete') === 'true') {
          clearInterval(popupCheck);
          this.storage.removeItem('sso_auth_complete');

          // Close popup if still open
          if (this.ssoPopup && !this.ssoPopup.closed) {
            try {
              this.ssoPopup.close();
            } catch (e) {
              // Ignore close errors
            }
          }

          // Auth successful - refresh auth state, fetch profile and navigate
          this.oneIdLoginLoading = true;
          this.cognitoService.refreshAuthState().then((authenticated) => {
            if (!authenticated) {
              this.storage.removeItem('sso_login');
              this.oneIdLoginLoading = false;
              this.loginError = true;
              this.loginErrorMessage = 'Authentication failed. Please try again.';
              return;
            }

            this.identity.fetchUserProfile();

            this.identity.getUserProfile().subscribe({
              next: (userData) => {
                if (userData?.user_data?.user_id) {
                  this.analytics.logLogin(userData?.user_data?.user_id);
                  this.storage.removeItem('sso_login');
                  this.oneIdLoginLoading = false;
                  const returnUrl = sessionStorage.getItem('returnUrl');
                  if (returnUrl) {
                    sessionStorage.removeItem('returnUrl');
                    this.router.navigateByUrl(returnUrl);
                  } else {
                    this.navigationService.navigate([]);
                  }
                }
              },
              error: () => {
                this.storage.removeItem('sso_login');
                this.oneIdLoginLoading = false;
                this.loginError = true;
                this.loginErrorMessage = 'Failed to retrieve user profile.';
              }
            });
          });
          return;
        }

        // Check for SSO auth error
        if (this.storage.getItem('sso_auth_error') === 'true') {
          clearInterval(popupCheck);
          this.storage.removeItem('sso_auth_error');
          this.storage.removeItem('sso_login');
          this.oneIdLoginLoading = false;
          this.loginError = true;
          this.loginErrorMessage = 'Authentication failed. Please try again.';

          // Close popup if still open
          if (this.ssoPopup && !this.ssoPopup.closed) {
            try {
              this.ssoPopup.close();
            } catch (e) {
              // Ignore close errors
            }
          }
          return;
        }

        // Check if popup is closed manually (without completing auth)
        if (!this.ssoPopup || this.ssoPopup.closed) {
          clearInterval(popupCheck);

          // Give some time for storage flags to be set
          setTimeout(() => {
            // Only handle if we haven't already processed
            if (this.storage.getItem('sso_login') && !this.storage.getItem('sso_auth_complete')) {
              this.oneIdLoginLoading = false;
              this.storage.removeItem('sso_login');
            }
          }, 500);
        }
      }, 300);
    } catch (error: any) {
      this.oneIdLoginLoading = false;
      this.storage.removeItem('sso_login');
      this.loginError = true;
      this.loginErrorMessage = error.message || 'SSO login failed. Please try again.';
    }
  }

  // ── Manual PKCE helpers (popup) ──────────────────────────────────────────

  private generateCodeVerifier(): string {
    const array = new Uint8Array(32);
    window.crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }

  private async generateCodeChallenge(verifier: string): Promise<string> {
    const data = new TextEncoder().encode(verifier);
    const digest = await window.crypto.subtle.digest('SHA-256', data);
    return btoa(String.fromCharCode(...new Uint8Array(digest)))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }

  private async initiatePKCEFlow(provider: string): Promise<void> {
    const codeVerifier = this.generateCodeVerifier();
    const codeChallenge = await this.generateCodeChallenge(codeVerifier);

    // Store verifier for retrieval in handlePopupCallback
    localStorage.setItem('pkce_key', codeVerifier);

    // force user re‑authentication at the OP to avoid silent SSO returns
    const baseUrl = this.cognitoService.getOAuthUrl(provider, true);
    window.location.href = `${baseUrl}&code_challenge=${encodeURIComponent(codeChallenge)}&code_challenge_method=S256`;
  }

  private handlePopupCallback(code: string): void {
    // Amplify is configured without OAuth in this context (see CognitoService constructor),
    // so the manual exchange below runs uncontested.
    const codeVerifier = localStorage.getItem('pkce_key');
    if (!codeVerifier) {
      this.storage.setItem('sso_auth_error', 'true');
      if (window.opener) {
        try { window.opener.postMessage({ type: 'sso-login-error' }, window.location.origin); } catch (_e) { /* cross-origin denied */ }
      }
      this.closePopupWindow();
      return;
    }

    this.cognitoService.exchangeCodeForTokens(code, codeVerifier)
      .then(tokens => {
        this.cognitoService.storeTokensInAmplifyFormat(tokens);
        localStorage.removeItem('pkce_key');
        this.storage.setItem('sso_auth_complete', 'true');
        if (window.opener) {
          try { window.opener.postMessage({ type: 'sso-login-success' }, window.location.origin); } catch (_e) { /* cross-origin denied */ }
        }
        this.closePopupWindow();
      })
      .catch(() => {
        this.storage.setItem('sso_auth_error', 'true');
        if (window.opener) {
          try { window.opener.postMessage({ type: 'sso-login-error' }, window.location.origin); } catch (_e) { /* cross-origin denied */ }
        }
        this.closePopupWindow();
      });
  }

  // ── Popup lifecycle ──────────────────────────────────────────────────────

  private setupPopupListener(): void {
    window.addEventListener('message', (event) => {
      if (event.origin !== window.location.origin) return;
      if (event.data.type === 'sso-login-success') this.handleSSOSuccess();
      else if (event.data.type === 'sso-login-error') this.handleSSOError();
    });
  }

  private closePopupWindow(): void {
    window.close();
    setTimeout(() => window.close(), 100);
    setTimeout(() => window.close(), 300);
  }

  private handleSSOSuccess(): void {
    this.storage.removeItem('sso_auth_complete');
    if (this.ssoPopup && !this.ssoPopup.closed) {
      try { this.ssoPopup.close(); } catch (_e) { /* ignore */ }
    }

    this.oneIdLoginLoading = true;
    this.cognitoService.refreshAuthState().then((authenticated) => {
      if (!authenticated) {
        this.storage.removeItem('sso_login');
        this.oneIdLoginLoading = false;
        this.loginError = true;
        this.loginErrorMessage = 'Authentication failed. Please try again.';
        return;
      }

      this.identity.fetchUserProfile();
      this.identity.getUserProfile().subscribe({
        next: (userData) => {
          if (userData?.user_data?.user_id) {
            this.analytics.logLogin(userData?.user_data?.user_id);
            this.storage.removeItem('sso_login');
            this.oneIdLoginLoading = false;
            const returnUrl = sessionStorage.getItem('returnUrl');
            if (returnUrl) {
              sessionStorage.removeItem('returnUrl');
              this.router.navigateByUrl(returnUrl);
            } else {
              this.navigationService.navigate([]);
            }
          }
        },
        error: () => {
          this.storage.removeItem('sso_login');
          this.oneIdLoginLoading = false;
          this.loginError = true;
          this.loginErrorMessage = 'Failed to retrieve user profile.';
        }
      });
    });
  }

  private handleSSOError(): void {
    this.storage.removeItem('sso_auth_error');
    this.storage.removeItem('sso_login');
    this.oneIdLoginLoading = false;
    this.loginError = true;
    this.loginErrorMessage = 'Authentication failed. Please try again.';
    if (this.ssoPopup && !this.ssoPopup.closed) {
      try { this.ssoPopup.close(); } catch (_e) { /* ignore */ }
    }
  }

}
