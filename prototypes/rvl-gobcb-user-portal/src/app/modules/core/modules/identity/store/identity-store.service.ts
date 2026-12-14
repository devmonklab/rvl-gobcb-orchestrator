import { Injectable, inject } from "@angular/core";
import { Store } from "@ngrx/store";
import { IdentityActions } from "./identity.actions";
import { Observable } from "rxjs";
import { selectAuthError, selectAuthLoader, selectAuthSuccess, selectInitNewUser, selectInitUserId, selectResetPasswordRequest, selectUserProfile } from "./identity.selectors";
import { Router } from "@angular/router";
import { UpdateProfile, UserProfile } from "@modules/core/models/user-profile";
import { InitSignUpPayload, ResetPassword, ResetPasswordRequest, SendOtp, SignInPayload, SignUpPayload, TokenResponse, VerifyOtp } from "@modules/core/models/user-auth";

@Injectable({
  providedIn: "root",
})
export class IdentityStoreService {
  private readonly router: Router = inject(Router);
  private readonly store: Store = inject(Store);

  // fetchUserProfile(): void {
  //   this.store.dispatch(IdentityActions.loadUserProfileInit());
  // }

  // getUserProfile(): Observable<UserProfile> {
  //   return this.store.select(selectUserProfile);
  // }

  // getUserRoles(): Observable<string[]> {
  //   return this.store.select(selectUserRoles);
  // }

  // getToken(credentials: SignInPayload): void {
  //   this.store.dispatch(IdentityActions.defaultSignInInit({ credentials }));
  // }

  // refreshAccessToken(): void {
  //   this.store.dispatch(IdentityActions.refreshAccessTokenInit());
  // }

  // createNewUser(signupModal: SignUpPayload): void {
  //   this.store.dispatch(IdentityActions.defaultSignUpInit({ signupModal }));
  // }

  //RVL

  initNewUser(initSignUpPayload: InitSignUpPayload): void {
    this.store.dispatch(IdentityActions.initSignUpInit({ initSignUpPayload }));
  }

  signUp(signUpPayload: SignUpPayload): void {
    this.store.dispatch(IdentityActions.signUpInit({ signUpPayload }));
  }

  getInitUserId(): Observable<string> {
    return this.store.select(selectInitUserId);
  }

  getInitNewUser(): Observable<InitSignUpPayload> {
    return this.store.select(selectInitNewUser);
  }

  getResetPasswordRequest(): Observable<ResetPasswordRequest> {
    return this.store.select(selectResetPasswordRequest);
  }

  sendEmailOtp(sendOtp: SendOtp): void {
    this.store.dispatch(IdentityActions.sendOTPEmailInit({ sendOtp }));
  }

  sendMobileOtp(sendOtp: SendOtp): void {
    this.store.dispatch(IdentityActions.sendOTPPhoneInit({ sendOtp }));
  }

  verifyEmailOtp(verifyOtp: VerifyOtp): void {
    this.store.dispatch(IdentityActions.verifyOTPEmailInit({ verifyOtp }));
  }

  verifyPhoneOtp(verifyOtp: VerifyOtp): void {
    this.store.dispatch(IdentityActions.verifyOTPPhoneInit({ verifyOtp }));
  }

  resetPasswordRequest(resetPasswordRequest: ResetPasswordRequest): void {
    this.store.dispatch(IdentityActions.passwordResetRequestInit({ resetPasswordRequest }));
  }

  resetPassword(resetPassword: ResetPassword): void {
    this.store.dispatch(IdentityActions.passwordResetInit({ resetPassword }));
  }

  fetchUserProfile(): void {
    this.store.dispatch(IdentityActions.fetchUserProfileInit());
  }

  getUserProfile(): Observable<UserProfile> {
    return this.store.select(selectUserProfile);
  }

  clearUserProfile() {
    this.store.dispatch(IdentityActions.clearUserProfile());
  }

  updateUserProfile(updateProfile: UpdateProfile) {
    this.store.dispatch(IdentityActions.updateUserProfileInit({updateProfile}));
  }

  getLoaderState(): Observable<boolean> {
    return this.store.select(selectAuthLoader);
  }

  getSuccessState(): Observable<string> {
    return this.store.select(selectAuthSuccess);
  }

  clearSuccessState() {
    this.store.dispatch(IdentityActions.clearAuthSuccess());
  }

  getErrorState(): Observable<string> {
    return this.store.select(selectAuthError);
  }

  clearErrorState() {
    this.store.dispatch(IdentityActions.clearAuthError());
  }

  clearAuthLoaderState() {
    this.store.dispatch(IdentityActions.authLoaderExit());
  }

  registerSSOUser(cognitoUser: any): void {
    this.store.dispatch(IdentityActions.registerSSOUserInit({ cognitoUser }));
  }

  //RVL

  // updateUserProfile(userProfile: UserProfile): void {
  //   this.store.dispatch(IdentityActions.updateUserProfileInit({ userProfile }));
  // }

  // signout(): void {
  //   this.store.dispatch(IdentityActions.signOutUserInit());
  // }

  // saveToken(token: TokenResponse): void {
  //   this.store.dispatch(IdentityActions.saveToken({ token }));
  // }

  // removeToken(): void {
  //   this.store.dispatch(IdentityActions.removeToken());
  // }

  // forgotPassword(payload: forgotPasswordPayload): Observable<string> {
  //   return this.identityApiService.forgotPassword(payload);
  // }

  // changePassword(payload: changePasswordPayload): void {
  //   this.store.dispatch(IdentityActions.changePasswordInit({ payload }));
  // }

  // resetPassword(payload: ResetPasswordRequest): Observable<void> {
  //   return this.identityApiService.resetPassword(payload);
  // }

}
