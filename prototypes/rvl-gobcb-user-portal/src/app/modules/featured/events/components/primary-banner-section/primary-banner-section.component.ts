import { isPlatformBrowser } from '@angular/common';
import { Component, inject, Inject, OnInit, PLATFORM_ID } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ImageTypeEnum } from '@modules/core/enums/Enums';
import { Banner } from '@modules/core/models/banner';
import { CommonState } from '@modules/core/modules/common/store/common.reducer';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { ImageApiService } from '@modules/core/services/api/image-api.service';
import { Store } from '@ngrx/store';
import { map, Observable, Subject, Subscription, takeUntil } from 'rxjs';

@Component({
  selector: 'app-primary-banner-section',
  templateUrl: './primary-banner-section.component.html',
  styleUrl: './primary-banner-section.component.scss',
  standalone: false,
})
export class PrimaryBannerSectionComponent implements OnInit {
  private imageSubscription: Subscription | undefined;
  private readonly imageApiService: ImageApiService = inject(ImageApiService);
  private readonly store = inject(Store<CommonState>);
  private destroy$ = new Subject<void>();
  public readonly sanitizer = inject(DomSanitizer);


  banner$: Observable<Banner[]>;
  banner: Banner[] = [];
  currentIndex: number = 0;
  private intervalId: any;
  visible: boolean = false;

  constructor(@Inject(PLATFORM_ID) private platformId: any) {
    this.banner$ = this.store.select(selectLandingPageImages).pipe(
      map((images: Banner[]) => {
        if (Array.isArray(images) && images.length > 0) {
          return images
            .filter((img) => {
              const isBannerType = img.type === ImageTypeEnum.Hero;
              const hasValidImage =
                typeof img.imageUrl === 'string' && img.imageUrl.trim().length > 0;
              return isBannerType && hasValidImage;
            })
            .sort((a, b) => a.displayOrder - b.displayOrder);
        }
        return [];
      }),
      takeUntil(this.destroy$)
    );

  }

  ngOnInit(): void {
    this.imageSubscription = this.banner$.subscribe((banners) => {
      this.banner = banners ?? [];
      if (this.banner.length > 0 && this.currentIndex >= this.banner.length) {
        this.currentIndex = 0;
      }
    });

    if (isPlatformBrowser(this.platformId)) {
      this.intervalId = setInterval(() => this.showNextImage(), 5000);
    }
  }

  showNextImage(): void {
    if (this.banner.length > 0) {
      this.currentIndex = (this.currentIndex + 1) % this.banner.length;
    }
  }

  goToImage(index: number): void {
    this.currentIndex = index;
  }

  prev(): void {
    this.currentIndex =
      this.currentIndex > 0 ? this.currentIndex - 1 : this.banner.length - 1;
  }

  next(): void {
    this.currentIndex =
      this.currentIndex < this.banner.length - 1 ? this.currentIndex + 1 : 0;
  }

  // prev() {
  //   if (this.currentIndex > 0) {
  //     this.currentIndex--;
  //   } else {
  //     this.currentIndex = this.banner.length - 1;
  //   }
  // }

  // next() {
  //   if (this.currentIndex < this.banner.length - 1) {
  //     this.currentIndex++;
  //   } else {
  //     this.currentIndex = 0;
  //   }
  // }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();

    if (isPlatformBrowser(this.platformId) && this.intervalId) {
      clearInterval(this.intervalId);
    }
    if (this.imageSubscription) {
      this.imageSubscription.unsubscribe();
    }
  }
}
