// SANDBOX-ONLY replacement for the AWS Cognito service: same public API, accounts live in the sandbox db.
import { inject, Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';
import { StorageService } from '@modules/core/services/storage.service';
import { load, save } from '../../../sandbox/db';

export interface IUser {
  email: string;
  password: string;
  showPassword?: boolean;
  code?: string;
  name?: string;
}

const SSO_USER = 'sandbox-user-oneid';

const cognitoError = (code: string, message: string) => Object.assign(new Error(message), { code, name: code });

@Injectable({
  providedIn: 'root',
})
export class CognitoService {
  private readonly storage: StorageService = inject(StorageService);
  private readonly authenticationSubject = new BehaviorSubject<boolean>(false);

  constructor() {
    this.sync(!!load().session);
  }

  public get isAuthenticated$() {
    return this.authenticationSubject.asObservable();
  }

  public signIn(user: IUser): Promise<any> {
    const state = load();
    const account = state.users.find((u) => u.phone === user.email);
    if (!account || account.password !== user.password) {
      return Promise.reject(cognitoError('NotAuthorizedException', 'Incorrect username or password.'));
    }
    this.startSession(account.user_id);
    return Promise.resolve('Sign-in successful.');
  }

  public confirmMFA(_user: IUser, _code: string): Promise<string> {
    return this.getAccessToken(); // the demo accounts have no MFA
  }

  public getAccessToken(): Promise<string> {
    const userId = load().session;
    if (!userId) return Promise.reject('No current user');
    const payload = btoa(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + 3600 }));
    return Promise.resolve(`sandbox.${payload}.unsigned`);
  }

  public signOut(_options?: { skipFederatedLogout?: boolean }): Promise<any> {
    const state = load();
    state.session = null;
    save(state);
    for (const key of ['was_sso_login', 'sso_login', 'sso_auth_complete', 'sso_auth_error']) this.storage.removeItem(key);
    this.sync(false);
    return Promise.resolve();
  }

  public federatedSignOut(): void {
    this.signOut().then(() => (window.location.href = '/'));
  }

  public isAuthenticated(): Promise<boolean> {
    return Promise.resolve(!!load().session);
  }

  public getUser(): Promise<any> {
    return load().session
      ? Promise.resolve({ username: load().session, attributes: { name: 'Nadia OneID', email: 'nadia.oneid@example.com', phone_number: '+8801800000022' } })
      : Promise.reject('No current user');
  }

  public updateUser(_user: IUser): Promise<any> {
    return Promise.resolve('SUCCESS');
  }

  public refreshSession(): Promise<string> {
    return this.getAccessToken();
  }

  public changePassword(oldPassword: string, newPassword: string): Promise<string> {
    const state = load();
    const account = state.users.find((u) => u.user_id === state.session);
    if (!account || account.password !== oldPassword) {
      return Promise.reject(cognitoError('NotAuthorizedException', 'Incorrect username or password.'));
    }
    account.password = newPassword;
    save(state);
    return Promise.resolve('Password changed successfully.');
  }

  public forgotPassword(_phone: string, _code: string, _newPassword: string): Promise<string> {
    return Promise.resolve('Password changed successfully.'); // the portal resets through the identity API
  }

  public handleAuthCallback(): Promise<any> {
    this.startSession(load().session ?? SSO_USER);
    this.storage.setItem('was_sso_login', 'true');
    return this.getUser();
  }

  public async refreshAuthState(): Promise<boolean> {
    const signedIn = !!load().session;
    if (signedIn) this.storage.setItem('was_sso_login', 'true');
    this.sync(signedIn);
    return signedIn;
  }

  public federatedSignIn(provider: string = 'oneid', forceLogin: boolean = false): Promise<any> {
    window.location.href = this.getOAuthUrl(provider, forceLogin);
    return new Promise(() => {});
  }

  public getOAuthUrl(provider: string = 'oneid', _forceLogin: boolean = false): string {
    return `${window.location.origin}/sandbox-oneid.html?identity_provider=${provider}`;
  }

  public exchangeCodeForTokens(code: string, _codeVerifier: string): Promise<any> {
    return code ? Promise.resolve({ id_token: SSO_USER }) : Promise.reject(new Error('Token exchange failed'));
  }

  public storeTokensInAmplifyFormat(_tokens: any): void {
    this.startSession(SSO_USER);
  }

  private startSession(userId: string): void {
    const state = load();
    state.session = userId;
    save(state);
    this.sync(true);
  }

  private sync(signedIn: boolean): void {
    if (signedIn) this.storage.setItem('rvl_cognito_auth', 'true');
    else this.storage.removeItem('rvl_cognito_auth');
    this.authenticationSubject.next(signedIn);
  }
}
