import { Component, inject, OnDestroy } from '@angular/core';
import { Store } from '@ngrx/store';
import { CommonState } from '@modules/core/modules/common/store/common.reducer';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { Banner } from '@modules/core/models/banner';
import { ImageTypeEnum } from '@modules/core/enums/Enums';
import { Observable, Subject } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-auth-page',
  templateUrl: './auth-page.component.html',
  styleUrls: ['./auth-page.component.scss'],
  standalone: false,
})
export class AuthPageComponent implements OnDestroy {
  private readonly store = inject(Store<CommonState>);
  private destroy$ = new Subject<void>();

  registrationImages$: Observable<string[]> = this.store.select(selectLandingPageImages).pipe(
    map((images: Banner[]) =>
      images
        .filter(img => img.type === ImageTypeEnum.Registration)
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map(img => img.imageUrl)
    ),
    takeUntil(this.destroy$)
  );

  constructor() {}

  ngOnDestroy() {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
