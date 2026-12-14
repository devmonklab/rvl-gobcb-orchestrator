import { createReducer, on, Action } from '@ngrx/store';
import * as CommonActions from './common.actions';
import { HeaderFooterData } from '../../../models/header-footer-data';

export interface CommonState {
  landingPageImages: any[];
  headerFooterData: HeaderFooterData | null;
  termsAndConditions: any | null;
  privacyPolicy: any | null;
  faqs: any[] | null;
  notices: any[] | null;
  loading: boolean;
  headerFooterLoading: boolean;
  error: any | null;
  headerFooterError: any | null;
}

export const initialState: CommonState = {
  landingPageImages: [],
  headerFooterData: null,
  termsAndConditions: null,
  privacyPolicy: null,
  faqs: null,
  notices: null,
  loading: false,
  headerFooterLoading: false,
  error: null,
  headerFooterError: null
};

const _commonReducer = createReducer(
  initialState,
  on(CommonActions.loadCommon, (state): CommonState => ({ ...state, loading: true })),
  on(CommonActions.loadCommonSuccess, (state, { data }): CommonState => {
    const termsAndConditions = data.find(item => item.type === 'Terms_Condition') || null;
    const privacyPolicy = data.find(item => item.type === 'Privacy_Policy') || null;
    const faqs = data.filter(item => item.type === 'FAQ').sort((a, b) => a.displayOrder - b.displayOrder) || [];
    const notices = data.filter(item => item.type === 'Notice').sort((a, b) => a.displayOrder - b.displayOrder) || [];
    
    return {
      ...state,
      landingPageImages: data,
      termsAndConditions,
      privacyPolicy,
      faqs,
      notices,
      loading: false,
      error: null
    };
  }),
  on(CommonActions.loadCommonFailure, (state, { error }): CommonState => ({
    ...state,
    loading: false,
    error
  })),
  
  on(CommonActions.loadHeaderFooterData, (state): CommonState => ({ 
    ...state, 
    headerFooterLoading: true,
    headerFooterError: null 
  })),
  on(CommonActions.loadHeaderFooterDataSuccess, (state, { data }): CommonState => ({
    ...state,
    headerFooterData: data,
    headerFooterLoading: false,
    headerFooterError: null
  })),
  on(CommonActions.loadHeaderFooterDataFailure, (state, { error }): CommonState => ({
    ...state,
    headerFooterLoading: false,
    headerFooterError: error
  }))
);

export function commonReducer(state: CommonState | undefined, action: Action) {
  return _commonReducer(state, action);
}
