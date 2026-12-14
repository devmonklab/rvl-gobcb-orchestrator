import { inject, Injectable } from '@angular/core';
import {
  catchError,
  mergeMap,
  startWith,
  switchMap,
} from 'rxjs/operators';
import { IdentityActions } from './identity.actions';
import { from, of, tap } from 'rxjs';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { Router } from '@angular/router';
import { StorageService } from '@modules/core/services/storage.service';
import { SendOtp } from '@modules/core/models/user-auth';
import { OtpType } from '@modules/core/enums/Enums';
import {
  KEY_REFRESH_TOKEN,
  KEY_TOKEN,
  KEY_TOKEN_EXPIRY,
  KEY_TOKEN_TYPE,
} from '@modules/core/const';
import { IdentityApiService } from '@modules/core/services/api/identity-api.service';
import { UserProfile } from '@modules/core/models/user-profile';
import { CognitoService } from '@modules/shared/services/cognito.service';
import { AnalyticsService } from '@modules/shared/services/analytics.service';
import { NavigationService } from '@modules/shared/services/navigation.service';

@Injectable()
export class IdentityEffects {
  private readonly localStorageService: StorageService = inject(StorageService);
  private readonly router: Router = inject(Router);
  private readonly actions$: Actions = inject(Actions);
  private readonly identityService: IdentityApiService = inject(IdentityApiService);
  private readonly storageService: StorageService = inject(StorageService);
  private readonly analytics : AnalyticsService = inject(AnalyticsService);
  private readonly cognitoService = inject(CognitoService);
  private readonly navigationService = inject(NavigationService);
  
  initSignUp$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.initSignUpInit),
      switchMap(({ initSignUpPayload }) =>
        this.identityService.initSignUp(initSignUpPayload).pipe(
          mergeMap((receive: any) => {
            const sendOtp: SendOtp = {
              type: OtpType.Email,
              destination: initSignUpPayload.email,
            };
            this.storageService.setItem('rvl_init_register', initSignUpPayload);
            return [
              IdentityActions.initSignUpSuccess({ initSignUpPayload }),
              IdentityActions.sendOTPEmailInit({ sendOtp }),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            this.storageService.removeItem('rvl_init_register');
            this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.initSignUpFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  sendOTPEmail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.sendOTPEmailInit),
      switchMap(({ sendOtp }) =>
        this.identityService.sendOtp(sendOtp).pipe(
          mergeMap((recieve: any) => {
            localStorage.setItem(
              'email_resend_code_timestamp',
              Date.now().toString()
            );
            this.navigationService.navigate(['auth', 'verify-email']);
            return [IdentityActions.sendOTPEmailSuccess()];
          }),
          catchError((error) => {
          this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.sendOTPEmailFailure({
                error: error?.error?.status_message,
              })
            );
          })
        )
      )
    )
  );

  verifyOTPEmail$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.verifyOTPEmailInit),
      switchMap(({ verifyOtp }) =>
        this.identityService.verifyOtp(verifyOtp).pipe(
          mergeMap((recieve: any) => {
            this.storageService.removeItem('email_resend_code_timestamp');
            this.navigationService.navigate(['auth', 'email-verified']);
            return [
              IdentityActions.verifyOTPEmailSuccess(),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
          this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.verifyOTPEmailFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  sendOTPPhone$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.sendOTPPhoneInit),
      switchMap(({ sendOtp }) =>
        this.identityService.sendOtp(sendOtp).pipe(
          mergeMap((recieve: any) => {
            localStorage.setItem(
              'phone_resend_code_timestamp',
              Date.now().toString()
            );
            this.navigationService.navigate(['auth', 'verify-phone']);
            return [IdentityActions.sendOTPPhoneSuccess()];
          }),
          catchError((error) => {
          this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.sendOTPPhoneFailure({
                error: error?.error?.status_message,
              })
            );
          })
        )
      )
    )
  );

  verifyOTPPhone$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.verifyOTPPhoneInit),
      switchMap(({ verifyOtp }) =>
        this.identityService.verifyOtp(verifyOtp).pipe(
          mergeMap((recieve) => {
            this.storageService.setItem('rvl_init_id', recieve.user_id);
            this.storageService.removeItem('phone_resend_code_timestamp');
            this.navigationService.navigate(['auth', 'phone-verified']);
            return [
              IdentityActions.verifyOTPPhoneSuccess({
                userid: recieve.user_id,
              }),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
          this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.verifyOTPPhoneFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  signUp$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.signUpInit),
      switchMap(({ signUpPayload }) =>
        this.identityService.signUp(signUpPayload).pipe(
          mergeMap((recieve: any) => {
            this.storageService.removeItem('rvl_init_register');
            this.storageService.removeItem('rvl_init_id');
            this.navigationService.navigate(['auth', 'login']);
            return [
              IdentityActions.signUpSuccess({
                signUpPayload,
                success: 'sign_up_success',
              }),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.signUpFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  resetPasswordRequest$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.passwordResetRequestInit),
      switchMap(({ resetPasswordRequest }) =>
        this.identityService.resetPasswordRequest(resetPasswordRequest).pipe(
          mergeMap((recieve: any) => {
            // this.storageService.removeItem('rvl_init_register');
            // this.storageService.removeItem('rvl_init_id');
            this.storageService.setItem('rvl_reset_pass', resetPasswordRequest);
            localStorage.setItem(
              'pass_reset_code_timestamp',
              Date.now().toString()
            );
            this.navigationService.navigate(['auth', 'reset-password-code']);
            return [
              IdentityActions.passwordResetRequestSuccess({
                resetPasswordRequest,
              }),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            // this.storageService.removeItem('rvl_init_register');
            // this.storageService.removeItem('rvl_init_id');
            // this.router.navigate(['auth/register']);
            this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.passwordResetRequestFailure({
                error:
                  error?.error?.status_message ??
                  'Something went wrong. Please try again.',
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  resetPassword$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.passwordResetInit),
      switchMap(({ resetPassword }) =>
        this.identityService.resetPassword(resetPassword).pipe(
          mergeMap((recieve: any) => {
            // this.storageService.removeItem('rvl_init_register');
            // this.storageService.removeItem('rvl_init_id');
            this.storageService.removeItem('rvl_reset_pass');
            this.storageService.removeItem('pass_reset_resend_code_otpcounter');
            this.storageService.removeItem('pass_reset_code_timestamp');
            this.navigationService.navigate(['auth', 'reset-password-verified']);
            return [
              IdentityActions.passwordResetSuccess(),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            // this.storageService.removeItem('rvl_init_register');
            // this.storageService.removeItem('rvl_init_id');
            // this.router.navigate(['auth/register']);
            this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.passwordResetFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );


  fetchUserProfile$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.fetchUserProfileInit),
      switchMap(() =>
        this.identityService.fetchUserProfile().pipe(
          mergeMap((user: UserProfile) => {
            this.analytics.setUserId(user?.user_data?.user_id)
            return [
              IdentityActions.fetchUserProfileSuccess({ userProfile: user }),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            this.analytics.logError(error?.error?.status_message);

            // Check if this is SSO login and user not found
            const isSSOLogin = this.storageService.getItem('sso_login') === 'true';

            if (error?.error?.status_message === 'user_not_found') {
              if (isSSOLogin) {
                // SSO user not found - trigger auto-registration
                return from(this.cognitoService.getUser()).pipe(
                  switchMap((cognitoUser) => {
                    return of(IdentityActions.registerSSOUserInit({ cognitoUser }));
                  }),
                  catchError(() => {
                    return of(
                      IdentityActions.fetchUserProfileFailure(),
                      IdentityActions.authLoaderExit()
                    );
                  })
                );
              } else {
                // Regular user not found - sign out
                this.cognitoService
                  .signOut({ skipFederatedLogout: true })
                  .then(() => {
                    this.storageService.removeItem('rvl_cognito_auth');
                    IdentityActions.clearUserProfile();
                    this.navigationService.navigate(['auth', 'login']);
                  });
              }
            }

            return of(
              IdentityActions.fetchUserProfileFailure(),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  updateUserProfile$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.updateUserProfileInit),
      switchMap(({ updateProfile }) =>
        this.identityService.updateUserProfile(updateProfile).pipe(
          mergeMap((success: any) => {
            return [
              IdentityActions.updateUserProfileSuccess({ success: success.status_message }),
              IdentityActions.fetchUserProfileInit(),
              IdentityActions.authLoaderExit(),
            ];
          }),
          catchError((error) => {
            this.analytics.logError(error?.error?.status_message);
            return of(
              IdentityActions.updateUserProfileFailure({
                error: error?.error?.status_message,
              }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  // Auto-register SSO user when they don't exist in backend
  registerSSOUser$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.registerSSOUserInit),
      switchMap(({ cognitoUser }) =>
        this.identityService.registerSSOUser(cognitoUser).pipe(
          // After successful registration, fetch the full profile from /my-profile
          switchMap(() =>
            this.identityService.fetchUserProfile().pipe(
              mergeMap((userProfile: UserProfile) => {
                this.storageService.removeItem('sso_login');
                this.analytics.setUserId(userProfile?.user_data?.user_id);

                // Navigate to home
                setTimeout(() => {
                  this.navigationService.navigate([]);
                }, 1000);

                return [
                  IdentityActions.registerSSOUserSuccess({ userProfile }),
                  IdentityActions.fetchUserProfileSuccess({ userProfile }),
                  IdentityActions.authLoaderExit(),
                ];
              }),
              catchError(() => {
                this.storageService.removeItem('sso_login');
                return of(
                  IdentityActions.registerSSOUserFailure({ error: 'Failed to fetch profile after registration' }),
                  IdentityActions.authLoaderExit()
                );
              })
            )
          ),
          catchError((error) => {
            this.analytics.logError('sso_registration_failed');
            this.storageService.removeItem('sso_login');

            // Sign out after registration failure
            this.cognitoService
              .signOut({ skipFederatedLogout: true })
              .then(() => {
                this.storageService.removeItem('rvl_cognito_auth');
                this.navigationService.navigate(['auth', 'login']);
              });

            return of(
              IdentityActions.registerSSOUserFailure({ error: error?.error?.status_message || error?.message }),
              IdentityActions.authLoaderExit()
            );
          }),
          startWith(IdentityActions.authLoaderInit())
        )
      )
    )
  );

  //   defaultSignUp$ = createEffect(() => this.actions$.pipe(
  //     ofType(IdentityActions.defaultSignUpInit),
  //     switchMap(({ signupModal }) => this.identityService.defaultSignUp(signupModal).pipe(
  //       map((token: UserProfile) => {
  //         const credentials: SignInPayload = {
  //           email: signupModal.email,
  //           password: signupModal.password
  //         }
  //         this.router.navigate(['/']);
  //         return IdentityActions.defaultSignInInit({ credentials });
  //       })
  //     ))
  //   ));

  //   updateUserProfileInit$ = createEffect(() => this.actions$.pipe(
  //     ofType(IdentityActions.updateUserProfileInit),
  //     switchMap(({ userProfile }) => this.identityService.updateUserProfile(userProfile).pipe(
  //       map((userProfile: UserProfile) => {
  //         return IdentityActions.updateUserProfileSuccess({ userProfile });
  //       })
  //     ))
  //   ));

  //   signOutUser$ = createEffect(() => this.actions$.pipe(
  //     ofType(IdentityActions.signOutUserInit),
  //     switchMap(() => {
  //       return [
  //         IdentityActions.signOutUserSuccess(),
  //         IdentityActions.removeToken()
  //       ];
  //     })
  //   ));

  //   changePassword$ = createEffect(() => this.actions$.pipe(
  //     ofType(IdentityActions.changePasswordInit),
  //     switchMap(({ payload }) => this.identityService.changePassword(payload).pipe(
  //       map(() => {
  //         return IdentityActions.changePasswordSuccess();
  //       })
  //     ))
  //   ));

  //   resetPassword$ = createEffect(() => this.actions$.pipe(
  //     ofType(IdentityActions.resetPasswordInit),
  //     switchMap(({ payload }) => this.identityService.resetPassword(payload).pipe(
  //       map(() => {
  //         return IdentityActions.resetPasswordSuccess();
  //       })
  //     ))
  //   ));

  saveToken$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(IdentityActions.saveToken),
        tap(({ token }) => {
          this.localStorageService.setItem(KEY_TOKEN, token.access_token);
          this.localStorageService.setItem(
            KEY_REFRESH_TOKEN,
            token.refresh_token
          );
          this.localStorageService.setItem(
            KEY_TOKEN_EXPIRY,
            new Date().setSeconds(new Date().getSeconds() + +token.expires_in)
          );
          this.localStorageService.setItem(KEY_TOKEN_TYPE, token.token_type);
        })
      ),
    { dispatch: false }
  );

  removeToken$ = createEffect(
    () =>
      this.actions$.pipe(
        ofType(IdentityActions.removeToken),
        tap(() => {
          this.localStorageService.removeItem(KEY_TOKEN);
          this.localStorageService.removeItem(KEY_REFRESH_TOKEN);
          this.localStorageService.removeItem(KEY_TOKEN_EXPIRY);
          this.localStorageService.removeItem(KEY_TOKEN_TYPE);
        })
      ),
    { dispatch: false }
  );

  deleteProfile$ = createEffect(() =>
    this.actions$.pipe(
      ofType(IdentityActions.deleteProfileInit), // Triggered by the delete profile action
      switchMap(() =>
        this.identityService.deleteUserProfile().pipe(
          mergeMap(() => {
            this.storageService.removeItem(KEY_TOKEN);
            this.storageService.removeItem(KEY_REFRESH_TOKEN);
            this.storageService.removeItem(KEY_TOKEN_EXPIRY);
            this.storageService.removeItem(KEY_TOKEN_TYPE);

            // Navigate to the logout or home page
            this.navigationService.navigate(['auth', 'login']);

            return [
              IdentityActions.deleteProfileSuccess(), // Dispatch success action
            ];
          }),
          catchError((error) => {
            return of(
              IdentityActions.deleteProfileFailure({
                error:
                  error?.error?.status_message ?? 'Failed to delete profile.',
              })
            );
          })
        )
      )
    )
  );
}
