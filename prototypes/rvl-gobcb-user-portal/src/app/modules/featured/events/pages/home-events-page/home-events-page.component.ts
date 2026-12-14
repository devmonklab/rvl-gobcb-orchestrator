import { Component, inject, OnDestroy } from '@angular/core';
import { EventApiService } from '@modules/core/services/api/event-api.service';
import { GeneralNotice } from '../../models/general-notice';
import { interval, Observable, Subscription } from 'rxjs';
import { map, takeUntil } from 'rxjs/operators';
import { StorageService } from '@modules/core/services/storage.service';
import { ImageApiService } from '@modules/core/services/api/image-api.service';
import { Banner } from '@modules/core/models/banner';
import { ImageTypeEnum } from '@modules/core/enums/Enums';
import { IdentityStoreService } from '@modules/core/modules/identity/store/identity-store.service';
import { Store } from '@ngrx/store';
import { CommonState } from '@modules/core/modules/common/store/common.reducer';
import { selectLandingPageImages, selectNotices } from '@modules/core/modules/common/store/common.selectors';
import { Subject } from 'rxjs';

@Component({
  selector: 'app-home-events-page',
  templateUrl: './home-events-page.component.html',
  styleUrls: ['./home-events-page.component.scss'],
  standalone: false,
})
export class HomeEventsPageComponent implements OnDestroy {
  private readonly eventApiService: EventApiService = inject(EventApiService);
  notices: GeneralNotice[] = [];
  eventImages: string[] = [];
  currentNotice: string = ''; // Current notice displayed in marquee
  private noticeIndex: number = 0; // To track the current notice index
  private noticeSubscription: Subscription | null = null; // To manage the interval subscription
  private storage: StorageService = inject(StorageService);
  private imageSubscription: Subscription | undefined;
  private readonly imageApiService: ImageApiService = inject(ImageApiService);
  private readonly identity: IdentityStoreService = inject(IdentityStoreService);
  private readonly store = inject(Store<CommonState>);
  private destroy$ = new Subject<void>();

  ngOnInit(): void {
    this.storage.removeItem('rvl_init_register');
    this.storage.removeItem('rvl_init_id');
    this.identity.clearAuthLoaderState();
    this.fetchAllGeneralNotices(); // Fetch notices but do not start the marquee
  }

  fetchAllGeneralNotices(): void {
    this.store.select(selectNotices).pipe(
      takeUntil(this.destroy$)
    ).subscribe((notices) => {
      if (notices && notices.length > 0) {
        const now = new Date();
        const filteredNotices = notices.filter(notice => {
          if (notice.startDateTime && notice.endDateTime) {
            const startDateTime = new Date(notice.startDateTime);
            const endDateTime = new Date(notice.endDateTime);
            return now >= startDateTime && now <= endDateTime;
          }
          return true;
        });

        this.notices = filteredNotices.map(notice => ({
          id: notice.displayOrder,
          description: notice.description,
        }));
        this.startMarquee();
      }
    });

  }

 graffitiImages$: Observable<string[]> = this.store.select(selectLandingPageImages).pipe(
    map((images: Banner[]) =>
      images
        .filter(img => img.type === ImageTypeEnum.Grafitti)
        .map(img => img.imageUrl)
    )
  );

  advertisementImages$: Observable<string[]> = this.store.select(selectLandingPageImages).pipe(
    map((images: Banner[]) =>
      images
        .filter(img => img.type === ImageTypeEnum.Advertisement)
        .map(img => img.imageUrl)
    )
  );

  startMarquee(): void {
    if (this.notices.length > 0) {
      this.startNoticeRotation();
    } else {
    }
  }

  startNoticeRotation(): void {
    // Concatenate all notices into a single string, ensuring there's space between them
    this.currentNotice = this.notices
      .map((notice) => {
        // Strip block-level HTML tags that cause vertical stacking
        const cleaned = notice.description
          .replace(/<\/?(div|p|br)[^>]*>/gi, ' ')
          .replace(/\s+/g, ' ')
          .trim();
        return ' &#160; ' + cleaned;
      })
      .join('&#160; &#160; &#160; || &#160; &#160; &#160;');
  }

  ngOnDestroy(): void {
    // Clean up the interval subscription to prevent memory leaks
    if (this.noticeSubscription) {
      this.noticeSubscription.unsubscribe();
    }
    this.destroy$.next();
    this.destroy$.complete();
  }

  // graffitiImages: string[] = [
  //   'assets/icons/homepage/graffiti.png',
  //   'assets/icons/gallery/gl1.png',
  //   'assets/icons/gallery/gl2.png',
  //   'assets/icons/gallery/gl3.png',
  //   'assets/icons/gallery/gl4.png',
  //   'assets/icons/gallery/gl5.png',
  //   'assets/icons/gallery/gl6.png',
  // ];
}
