import { identityFeatureKey, IdentityState } from './identity.reducer';
import { createFeatureSelector, createSelector } from '@ngrx/store';

export const selectIdentityState = createFeatureSelector<IdentityState>(identityFeatureKey);
// export const selectUserProfile = createSelector(selectIdentityState, ({userProfile}: IdentityState) => userProfile);
// export const selectUserRoles = createSelector(selectUserProfile, userProfile => userProfile?.roles || []);
//rvl
export const selectInitNewUser = createSelector(selectIdentityState, ({ initSignUpPayload }: IdentityState) => initSignUpPayload);
export const selectResetPasswordRequest = createSelector(selectIdentityState, ({ resetPasswordRequest }: IdentityState) => resetPasswordRequest);
export const selectInitUserId = createSelector(selectIdentityState, ({ userid }: IdentityState) => userid);
export const selectUserProfile = createSelector(selectIdentityState, ({ userProfile }: IdentityState) => userProfile);
export const selectAuthError = createSelector(selectIdentityState, ({ error }: IdentityState) => error);
export const selectAuthSuccess = createSelector(selectIdentityState, ({ success }: IdentityState) => success);
export const selectAuthLoader = createSelector(selectIdentityState, ({ loader }: IdentityState) => loader);
