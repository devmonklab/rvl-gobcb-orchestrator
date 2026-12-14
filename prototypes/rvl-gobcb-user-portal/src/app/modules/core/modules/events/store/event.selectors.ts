import { createFeatureSelector, createSelector } from '@ngrx/store';
import { EventState } from './event.reducer';

export const selectEventState = createFeatureSelector<EventState>('events');

// All Events Selectors
export const selectAllEvents = createSelector(
  selectEventState,
  state => state.allEvents
);

export const selectAllEventsLoading = createSelector(
  selectEventState,
  state => state.allEventsLoading
);

export const selectAllEventsError = createSelector(
  selectEventState,
  state => state.allEventsError
);

export const selectLastProgramIdFilter = createSelector(
  selectEventState,
  state => state.lastProgramIdFilter
);

// Home Events Selectors
export const selectHomeEvents = createSelector(
  selectEventState,
  state => state.homeEvents
);

export const selectHomeEventsLoading = createSelector(
  selectEventState,
  state => state.homeEventsLoading
);

export const selectHomeEventsError = createSelector(
  selectEventState,
  state => state.homeEventsError
);

// Program Pricing Selectors
export const selectProgramPricing = createSelector(
  selectEventState,
  state => state.programPricing
);

export const selectProgramPricingLoading = createSelector(
  selectEventState,
  state => state.programPricingLoading
);

export const selectProgramPricingError = createSelector(
  selectEventState,
  state => state.programPricingError
);

// Get specific program pricing by ID
export const selectProgramPricingById = (programId: string) => createSelector(
  selectProgramPricing,
  programPricing => programPricing.find(p => p.programId.toString() === programId)
);

// Check if program pricing data exists (cached)
export const selectHasProgramPricingData = createSelector(
  selectProgramPricing,
  programPricing => programPricing.length > 0
);
