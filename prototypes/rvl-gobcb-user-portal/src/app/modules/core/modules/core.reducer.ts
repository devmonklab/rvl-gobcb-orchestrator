import { ActionReducerMap, MetaReducer } from '@ngrx/store';
import { InjectionToken } from '@angular/core';
import { identityFeatureKey, identityReducer, IdentityState } from '../modules/identity/store/identity.reducer';
import { stateLogger } from '../services/state.logger';
import { routerReducer, RouterReducerState } from '@ngrx/router-store';

export interface State {
  [identityFeatureKey]: IdentityState;
  router: RouterReducerState;
}

export const metaReducers: MetaReducer<any>[] = [stateLogger] ;
export const REDUCER_TOKEN = new InjectionToken<ActionReducerMap<State>>('Registered Reducers', {
  factory: (): ActionReducerMap<State> => ({
    [identityFeatureKey]: identityReducer,
    router: routerReducer,
  })
});


