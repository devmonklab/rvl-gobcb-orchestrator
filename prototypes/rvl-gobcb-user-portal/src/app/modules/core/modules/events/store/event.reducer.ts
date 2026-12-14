import { createReducer, on, Action } from '@ngrx/store';
import * as EventActions from './event.actions';
import { HomeEvent } from '../../../../featured/events/models/home-event';
import { ProgramPricing } from '../../../interfaces/Ticket-Pricing/ticket-pricing';

export interface EventState {
  allEvents: HomeEvent[];
  homeEvents: HomeEvent[];
  programPricing: ProgramPricing[];
  allEventsLoading: boolean;
  homeEventsLoading: boolean;
  programPricingLoading: boolean;
  allEventsError: any | null;
  homeEventsError: any | null;
  programPricingError: any | null;
  lastProgramIdFilter: string | null;
}

export const initialState: EventState = {
  allEvents: [],
  homeEvents: [],
  programPricing: [],
  allEventsLoading: false,
  homeEventsLoading: false,
  programPricingLoading: false,
  allEventsError: null,
  homeEventsError: null,
  programPricingError: null,
  lastProgramIdFilter: null
};

const _eventReducer = createReducer(
  initialState,

  // Load All Events
  on(EventActions.loadAllEvents, (state, { programId }): EventState => ({
    ...state,
    allEventsLoading: true,
    allEventsError: null,
    lastProgramIdFilter: programId || null
  })),
  on(EventActions.loadAllEventsSuccess, (state, { events }): EventState => ({
    ...state,
    allEvents: events,
    allEventsLoading: false,
    allEventsError: null
  })),
  on(EventActions.loadAllEventsFailure, (state, { error }): EventState => ({
    ...state,
    allEventsLoading: false,
    allEventsError: error
  })),

  // Load Home Events
  on(EventActions.loadHomeEvents, (state): EventState => ({
    ...state,
    homeEventsLoading: true,
    homeEventsError: null
  })),
  on(EventActions.loadHomeEventsSuccess, (state, { events }): EventState => ({
    ...state,
    homeEvents: events,
    homeEventsLoading: false,
    homeEventsError: null
  })),
  on(EventActions.loadHomeEventsFailure, (state, { error }): EventState => ({
    ...state,
    homeEventsLoading: false,
    homeEventsError: error
  })),

  // Load Program Pricing
  on(EventActions.loadProgramPricing, (state): EventState => ({
    ...state,
    programPricingLoading: true,
    programPricingError: null
  })),
  on(EventActions.loadProgramPricingSuccess, (state, { programPricing }): EventState => ({
    ...state,
    programPricing: programPricing,
    programPricingLoading: false,
    programPricingError: null
  })),
  on(EventActions.loadProgramPricingFailure, (state, { error }): EventState => ({
    ...state,
    programPricingLoading: false,
    programPricingError: error
  })),

  // Clear Events
  on(EventActions.clearEvents, (): EventState => initialState)
);

export function eventReducer(state: EventState | undefined, action: Action) {
  return _eventReducer(state, action);
}
