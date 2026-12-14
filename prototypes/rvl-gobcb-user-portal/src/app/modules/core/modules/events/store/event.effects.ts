import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { EventApiService } from '../../../services/api/event-api.service';
import * as EventActions from './event.actions';
import { mergeMap, map, catchError, of } from 'rxjs';

@Injectable()
export class EventEffects {
  private readonly actions$ = inject(Actions);
  private readonly eventApiService = inject(EventApiService);

  loadAllEvents$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EventActions.loadAllEvents),
      mergeMap(({ programId }) =>
        this.eventApiService.getAllEvents(programId ? { programId } : undefined).pipe(
          map(events => EventActions.loadAllEventsSuccess({ events })),
          catchError(error => of(EventActions.loadAllEventsFailure({ error })))
        )
      )
    )
  );

  loadHomeEvents$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EventActions.loadHomeEvents),
      mergeMap(({ numberOfEvents }) =>
        this.eventApiService.getHomeEvents(numberOfEvents).pipe(
          map(events => EventActions.loadHomeEventsSuccess({ events })),
          catchError(error => of(EventActions.loadHomeEventsFailure({ error })))
        )
      )
    )
  );

  loadProgramPricing$ = createEffect(() =>
    this.actions$.pipe(
      ofType(EventActions.loadProgramPricing),
      mergeMap(() =>
        this.eventApiService.getProgramPricing().pipe(
          map(programPricing => EventActions.loadProgramPricingSuccess({ programPricing })),
          catchError(error => of(EventActions.loadProgramPricingFailure({ error })))
        )
      )
    )
  );
}
