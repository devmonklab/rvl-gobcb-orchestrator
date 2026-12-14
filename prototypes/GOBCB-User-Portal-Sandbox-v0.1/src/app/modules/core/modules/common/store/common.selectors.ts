import { createFeatureSelector, createSelector } from '@ngrx/store';
import { CommonState } from './common.reducer';

export const selectCommonState = createFeatureSelector<CommonState>('common');

export const selectLandingPageImages = createSelector(
  selectCommonState,
  state => state.landingPageImages
);

export const selectCommonLoading = createSelector(
  selectCommonState,
  state => state.loading
);

export const selectHeaderFooterData = createSelector(
  selectCommonState,
  state => state.headerFooterData
);

export const selectHeaderFooterLoading = createSelector(
  selectCommonState,
  state => state.headerFooterLoading
);

export const selectHeaderFooterError = createSelector(
  selectCommonState,
  state => state.headerFooterError
);

export const selectSocialMediaUrls = createSelector(
  selectHeaderFooterData,
  (headerFooterData) => headerFooterData ? {
    facebookUrl: headerFooterData.facebookUrl,
    instagramUrl: headerFooterData.instagramUrl,
    linkedInUrl: headerFooterData.linkedInUrl,
    twitterUrl: headerFooterData.twitterUrl,
  } : null
);

export const selectBrandImageUrl = createSelector(
  selectHeaderFooterData,
  (headerFooterData) => headerFooterData?.brandImageUrl
);

export const selectContactInfo = createSelector(
  selectHeaderFooterData,
  (headerFooterData) => headerFooterData ? {
    phoneNumber: headerFooterData.phoneNumber,
    email: headerFooterData.email,
    officeAddress: headerFooterData.officeAddress,
    title: headerFooterData.title,
    poweredByImageUrl: headerFooterData.poweredByImageUrl
  } : null
);

export const selectTermsAndConditions = createSelector(
  selectCommonState,
  state => state.termsAndConditions
);

export const selectPrivacyPolicy = createSelector(
  selectCommonState,
  state => state.privacyPolicy
);

export const selectFaqs = createSelector(
  selectCommonState,
  state => state.faqs
);

export const selectNotices = createSelector(
  selectCommonState,
  state => state.notices
);

