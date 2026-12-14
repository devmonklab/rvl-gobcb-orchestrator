import { createAction, props } from '@ngrx/store';
import { HomeEvent } from '../../../../featured/events/models/home-event';
import { ProgramPricing } from '../../../interfaces/Ticket-Pricing/ticket-pricing';

// Load All Events
export const loadAllEvents = createAction(
  '[Event API] Load All Events',
  props<{ programId?: string }>()
);

export const loadAllEventsSuccess = createAction(
  '[Event API] Load All Events Success',
  props<{ events: HomeEvent[] }>()
);

export const loadAllEventsFailure = createAction(
  '[Event API] Load All Events Failure',
  props<{ error: any }>()
);

// Load Home Events
export const loadHomeEvents = createAction(
  '[Event API] Load Home Events',
  props<{ numberOfEvents: number }>()
);

export const loadHomeEventsSuccess = createAction(
  '[Event API] Load Home Events Success',
  props<{ events: HomeEvent[] }>()
);

export const loadHomeEventsFailure = createAction(
  '[Event API] Load Home Events Failure',
  props<{ error: any }>()
);

// Load Program Pricing
export const loadProgramPricing = createAction(
  '[Event API] Load Program Pricing'
);

export const loadProgramPricingSuccess = createAction(
  '[Event API] Load Program Pricing Success',
  props<{ programPricing: ProgramPricing[] }>()
);

export const loadProgramPricingFailure = createAction(
  '[Event API] Load Program Pricing Failure',
  props<{ error: any }>()
);

// Clear Events (optional - for cleanup)
export const clearEvents = createAction(
  '[Event] Clear Events'
);
