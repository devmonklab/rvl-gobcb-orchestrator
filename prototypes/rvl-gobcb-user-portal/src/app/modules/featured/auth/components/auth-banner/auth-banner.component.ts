import { isPlatformBrowser } from '@angular/common';
import { Component, Inject, Input, OnDestroy, OnInit, OnChanges, PLATFORM_ID } from '@angular/core';

@Component({
    selector: 'app-auth-banner',
    templateUrl: './auth-banner.component.html',
    styleUrls: ['./auth-banner.component.scss'],
    standalone: false
})
export class AuthBannerComponent implements OnInit, OnChanges, OnDestroy {
  @Input() title: string = '';
  @Input() date: string = '';
  @Input() description: string = '';
  @Input() imageUrls: string[] = [];

  currentIndex: number = 0;
  private intervalId: any;

  constructor(@Inject(PLATFORM_ID) private platformId: any) {}

  ngOnInit() {
    this.startCarousel();
  }

  ngOnChanges() {
    this.startCarousel();
  }

  private startCarousel() {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }

    if (isPlatformBrowser(this.platformId) && this.imageUrls && this.imageUrls.length > 1) {
      this.intervalId = setInterval(() => {
        this.showNextImage();
      }, 5000);
    }
  }

  showNextImage(): void {
    if (this.imageUrls && this.imageUrls.length > 0) {
      this.currentIndex = (this.currentIndex + 1) % this.imageUrls.length;
    }
  }

  next() {
    if (this.imageUrls && this.imageUrls.length > 0) {
      this.currentIndex = (this.currentIndex + 1) % this.imageUrls.length;
    }
  }

  prev() {
    if (this.imageUrls && this.imageUrls.length > 0) {
      this.currentIndex =
        this.currentIndex > 0
          ? this.currentIndex - 1
          : this.imageUrls.length - 1;
    }
  }

  goToImage(index: number) {
    this.currentIndex = index;
  }

  ngOnDestroy(): void {
    if (isPlatformBrowser(this.platformId) && this.intervalId) {
      clearInterval(this.intervalId);
    }
  }
}
