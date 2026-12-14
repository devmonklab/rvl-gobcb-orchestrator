import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from 'environments/environment';
import {
  changePasswordPayload,
  forgotPasswordPayload,
  InitSignUpPayload,
  RefreshTokenPayload,
  ResetPassword,
  ResetPasswordRequest,
  SendOtp,
  SignInPayload,
  SignUpPayload,
  TokenResponse,
  VerifyOtp,
} from '@modules/core/models/user-auth';
import { UpdateProfile, UserProfile } from '@modules/core/models/user-profile';

@Injectable({
  providedIn: 'root',
})
export class IdentityApiService {
  private readonly identityBaseUrl: string = `${environment.services.identity}`;
  private readonly headerkey: string = `${environment.headerkey}`;
  private readonly httpClient = inject(HttpClient);

  constructor() {}

  private getAuthHeaders(): HttpHeaders {
    return new HttpHeaders({ Authorization: `${this.headerkey}` });
  }

  initSignUp(initSignUp: InitSignUpPayload): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/user/register-cached`,
      initSignUp,
      { headers: this.getAuthHeaders() }
    );
  }

  sendOtp(sendOtp: SendOtp): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/otp/send-otp`,
      sendOtp,
      { headers: this.getAuthHeaders() }
    );
  }

  verifyOtp(verifyOtp: VerifyOtp): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/otp/verify-otp`,
      verifyOtp,
      { headers: this.getAuthHeaders() }
    );
  }

  signUp(signUpPayload: SignUpPayload): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/user/register`,
      signUpPayload,
      { headers: this.getAuthHeaders() }
    );
  }

  fetchUserProfile(): Observable<UserProfile> {
    return this.httpClient.get<UserProfile>(
      `${this.identityBaseUrl}/user/my-profile`,
      { headers: this.getAuthHeaders() }
    );
  }

  resetPasswordRequest(
    resetPasswordRequest: ResetPasswordRequest
  ): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/otp/password-reset-request`,
      resetPasswordRequest,
      { headers: this.getAuthHeaders() }
    );
  }

  resetPassword(resetPassword: ResetPassword): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/otp/password-reset`,
      resetPassword,
      { headers: this.getAuthHeaders() }
    );
  }

  deleteUserProfile(): Observable<any> {
    return this.httpClient.delete<any>(
      `${this.identityBaseUrl}/user/delete-my-profile`,
      {
        headers: this.getAuthHeaders(),
      }
    );
  }

  updateUserProfile(updateProfile: UpdateProfile): Observable<UserProfile> {
    return this.httpClient.put<UserProfile>(
      `${this.identityBaseUrl}/user/my-profile`,
      updateProfile
    );
  }

  //remove this

  defaultLogin(credentials: SignInPayload): Observable<TokenResponse> {
    return this.httpClient.post<TokenResponse>(
      `${this.identityBaseUrl}/token`,
      credentials
    );
  }

  refreshAccessToken(
    credentials: RefreshTokenPayload
  ): Observable<TokenResponse> {
    return this.httpClient.post<TokenResponse>(
      `${this.identityBaseUrl}/refreshToken`,
      credentials
    );
  }

  defaultSignUp(signupModal: SignUpPayload): Observable<UserProfile> {
    return this.httpClient.post<UserProfile>(
      `${this.identityBaseUrl}`,
      signupModal
    );
  }

  forgotPassword(payload: forgotPasswordPayload): Observable<string> {
    return this.httpClient.post<string>(
      `${this.identityBaseUrl}/forgotpassword`,
      payload
    );
  }

  changePassword(payload: changePasswordPayload): Observable<void> {
    return this.httpClient.post<void>(
      `${this.identityBaseUrl}/password`,
      payload
    );
  }

  registerSSOUser(cognitoUser: any): Observable<any> {
    return this.httpClient.post<any>(
      `${this.identityBaseUrl}/user/register-sso`,
      cognitoUser,
      { headers: this.getAuthHeaders() }
    );
  }

  // resetPassword(payload: ResetPasswordRequest): Observable<void> {
  //   return this.httpClient.post<void>(`${this.identityBaseUrl}/resetPassword`, payload);
  // }
}
