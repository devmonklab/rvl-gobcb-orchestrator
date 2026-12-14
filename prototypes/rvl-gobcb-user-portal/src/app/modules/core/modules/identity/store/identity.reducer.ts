import {createReducer, on} from '@ngrx/store';
import {IdentityActions} from './identity.actions';
import { UserProfile } from '@modules/core/models/user-profile';
import { InitSignUpPayload, ResetPasswordRequest } from '@modules/core/models/user-auth';
export const identityFeatureKey = 'identity';

export interface IdentityState {
  initSignUpPayload: InitSignUpPayload | null;
  resetPasswordRequest: ResetPasswordRequest | null;
  userid: string;
  userProfile: UserProfile | null;
  loader: boolean;
  isLoggedIn: boolean;
  error: string;
  success: string;
}

export const initialIdentityState: IdentityState = {
  initSignUpPayload: null,
  resetPasswordRequest: null,
  userProfile: null,
  isLoggedIn: false,
  loader: false,
  userid: '',
  error: '',
  success: ''
};

export const identityReducer = createReducer(
  initialIdentityState,
  // on(IdentityActions.loadUserProfileSuccess, (state, {userProfile}): IdentityState => ({
  //   ...state,
  //   userProfile,
  //   isLoggedIn: true
  // })),
  on(IdentityActions.initSignUpSuccess, (state, { initSignUpPayload }): IdentityState => ({...state, initSignUpPayload})),
  on(IdentityActions.passwordResetRequestSuccess, (state, { resetPasswordRequest }): IdentityState => ({...state, resetPasswordRequest})),
  on(IdentityActions.signUpSuccess, (state, { signUpPayload, success }): IdentityState => ({...state, success})),
  on(IdentityActions.verifyOTPPhoneSuccess, (state, { userid }): IdentityState => ({...state, userid})),
  on(IdentityActions.fetchUserProfileSuccess, (state, { userProfile }): IdentityState => ({...state, userProfile})),
  on(IdentityActions.updateUserProfileSuccess, (state, { success }): IdentityState => ({...state, success  })),

  // on(IdentityActions.updateUserProfileSuccess, (state, {userProfile}): IdentityState => ({...state, userProfile})),
  // on(IdentityActions.signOutUserSuccess, (state): IdentityState => ({...state, userProfile: null, isLoggedIn: false})),
  // on(IdentityActions.removeToken, (state): IdentityState => ({...state, userProfile: null, isLoggedIn: false}))
  on(IdentityActions.initSignUpFailure, (state, { error }): IdentityState => ({...state, error})),
  on(IdentityActions.verifyOTPEmailFailure, (state, { error }): IdentityState => ({...state, error})),
  on(IdentityActions.verifyOTPPhoneFailure, (state, { error }): IdentityState => ({...state, error})),
  on(IdentityActions.signUpFailure, (state, { error }): IdentityState => ({...state, error})),
  on(IdentityActions.updateUserProfileFailure, (state, { error }): IdentityState => ({...state, error})),

  on(IdentityActions.passwordResetRequestFailure, (state, { error }): IdentityState => ({...state, error})),
  on(IdentityActions.passwordResetFailure, (state, { error }): IdentityState => ({...state, error})),
  
  on(IdentityActions.authLoaderInit, (state): IdentityState => ({...state, loader: true })),
  on(IdentityActions.authLoaderExit, (state): IdentityState => ({...state, loader: false })),

  on(IdentityActions.clearUserProfile, (state): IdentityState => ({...state, userProfile: null})),
  on(IdentityActions.clearAuthSuccess, (state): IdentityState => ({...state, success: '' })),
  on(IdentityActions.clearAuthError, (state): IdentityState => ({...state, error: '' }))
);
