import { ActionReducer } from '@ngrx/store';

export const stateLogger = (reducer: ActionReducer<any>): ActionReducer<any> => {
  return (state, action)  => {
    return reducer(state, action);
  };
}
