import { Injectable } from '@angular/core';
import { Store } from '@ngrx/store';
import { Observable, combineLatest, take } from 'rxjs';
import * as EventActions from './event.actions';
import * as EventSelectors from './event.selectors';
import { HomeEvent } from '../../../../featured/events/models/home-event';
import { ProgramPricing } from '../../../interfaces/Ticket-Pricing/ticket-pricing';

@Injectable({ providedIn: 'root' })
export class EventStoreService {
  constructor(private store: Store) {}

  // Load All Events
  loadAllEvents(programId?: string): void {
    this.store.dispatch(EventActions.loadAllEvents({ programId }));
  }

  getAllEvents(): Observable<HomeEvent[]> {
    return this.store.select(EventSelectors.selectAllEvents);
  }

  getAllEventsLoading(): Observable<boolean> {
    return this.store.select(EventSelectors.selectAllEventsLoading);
  }

  getAllEventsError(): Observable<any> {
    return this.store.select(EventSelectors.selectAllEventsError);
  }

  // Load Home Events
  loadHomeEvents(numberOfEvents: number): void {
    this.store.dispatch(EventActions.loadHomeEvents({ numberOfEvents }));
  }

  getHomeEvents(): Observable<HomeEvent[]> {
    return this.store.select(EventSelectors.selectHomeEvents);
  }

  getHomeEventsLoading(): Observable<boolean> {
    return this.store.select(EventSelectors.selectHomeEventsLoading);
  }

  getHomeEventsError(): Observable<any> {
    return this.store.select(EventSelectors.selectHomeEventsError);
  }

  // Load Program Pricing with smart caching
  loadProgramPricing(): void {
    // Check if data already exists and is loading
    combineLatest([
      this.store.select(EventSelectors.selectHasProgramPricingData),
      this.store.select(EventSelectors.selectProgramPricingLoading)
    ]).pipe(take(1)).subscribe(([hasData, isLoading]) => {
      // Only dispatch if we don't have data and we're not currently loading
      if (!hasData && !isLoading) {
        this.store.dispatch(EventActions.loadProgramPricing());
      }
    });
  }

  // Force reload program pricing (bypass cache)
  reloadProgramPricing(): void {
    this.store.dispatch(EventActions.loadProgramPricing());
  }

  getProgramPricing(): Observable<ProgramPricing[]> {
    return this.store.select(EventSelectors.selectProgramPricing);
  }

  getProgramPricingLoading(): Observable<boolean> {
    return this.store.select(EventSelectors.selectProgramPricingLoading);
  }

  getProgramPricingError(): Observable<any> {
    return this.store.select(EventSelectors.selectProgramPricingError);
  }

  getProgramPricingById(programId: string): Observable<ProgramPricing | undefined> {
    return this.store.select(EventSelectors.selectProgramPricingById(programId));
  }

  getHasProgramPricingData(): Observable<boolean> {
    return this.store.select(EventSelectors.selectHasProgramPricingData);
  }

  // Clear all event data
  clearEvents(): void {
    this.store.dispatch(EventActions.clearEvents());
  }
}
