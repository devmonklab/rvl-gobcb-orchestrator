import { inject, Injectable } from '@angular/core';
import { Actions, createEffect, ofType } from '@ngrx/effects';
import { CommonApiService } from '../../../services/api/common-api.service';
import { FooterApiService } from '../../../services/api/footer-api.service';
import * as CommonActions from './common.actions';
import { mergeMap, map, catchError, of } from 'rxjs';

@Injectable()
export class CommonEffects {
  private readonly actions$ = inject(Actions);
  private readonly api = inject(CommonApiService);
  private readonly footerApi = inject(FooterApiService);

  loadCommon$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CommonActions.loadCommon),
      mergeMap(() =>
        this.api.fetchCommon().pipe(
          map(data => CommonActions.loadCommonSuccess({ data })),
          catchError(error => of(CommonActions.loadCommonFailure({ error })))
        )
      )
    )
  );

  loadHeaderFooterData$ = createEffect(() =>
    this.actions$.pipe(
      ofType(CommonActions.loadHeaderFooterData),
      mergeMap(() =>
        this.footerApi.getSocialMediaUrls().pipe(
          map(data => {
            if (data) {
              return CommonActions.loadHeaderFooterDataSuccess({ data });
            } else {
              return CommonActions.loadHeaderFooterDataFailure({ error: 'No data received' });
            }
          }),
          catchError(error => of(CommonActions.loadHeaderFooterDataFailure({ error })))
        )
      )
    )
  );
}

