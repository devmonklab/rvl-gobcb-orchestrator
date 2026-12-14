import { createAction, props } from '@ngrx/store';
import { HeaderFooterData } from '../../../models/header-footer-data';

export const loadCommon = createAction('[Common API] Load Common');

export const loadCommonSuccess = createAction(
  '[Common API] Load Common Success',
  props<{ data: any[] }>()
);

export const loadCommonFailure = createAction(
  '[Common API] Load Common Failure',
  props<{ error: any }>()
);

export const loadHeaderFooterData = createAction(
  '[Common API] Load Header Footer Data'
);

export const loadHeaderFooterDataSuccess = createAction(
  '[Common API] Load Header Footer Data Success',
  props<{ data: HeaderFooterData }>()
);

export const loadHeaderFooterDataFailure = createAction(
  '[Common API] Load Header Footer Data Failure',
  props<{ error: any }>()
);
