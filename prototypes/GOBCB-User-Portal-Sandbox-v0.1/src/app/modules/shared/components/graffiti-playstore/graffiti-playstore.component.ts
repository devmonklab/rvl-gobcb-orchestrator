import { isPlatformBrowser } from '@angular/common';
import { Component, inject, Inject, Input, OnInit, PLATFORM_ID } from '@angular/core';
import { Banner } from '@modules/core/models/banner';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { ImageTypeEnum } from '@modules/core/enums/Enums';

@Component({
  selector: 'app-graffiti-playstore',
  templateUrl: './graffiti-playstore.component.html',
  styleUrls: ['./graffiti-playstore.component.scss'],
  standalone: false,
})
export class GraffitiPlaystoreComponent implements OnInit {
  graffitiImages: string[] = [];
  currentIndex: number = 0;
  visible: boolean = false;
  isIOSDevice: boolean = false;
  
  private intervalId: any;

  private readonly store = inject(Store);
  @Input() inputGraffitiImages: string[] = [];

  graffitiImages$: Observable<string[]>;

  constructor(@Inject(PLATFORM_ID) private platformId: any) {}
  ngOnInit(): void {
    this.isIOSDevice = this.isIOS();

    this.graffitiImages$ = this.store.select(selectLandingPageImages).pipe(
      map((images: Banner[]) =>
        images
          .filter((img) => img.type === ImageTypeEnum.Grafitti)
          .sort((a, b) => a.displayOrder - b.displayOrder)
          .map((img) => img.imageUrl)
      )
    );

    this.graffitiImages$.subscribe((urls) => {
      this.visible = true;
      this.graffitiImages = urls.length ? urls : this.inputGraffitiImages;
    });

    if (isPlatformBrowser(this.platformId)) {
      this.intervalId = setInterval(() => {
        this.showNextImage();
      }, 5000);
    }
  }

  showNextImage(): void {
    if (this.graffitiImages.length > 0) {
      this.currentIndex = (this.currentIndex + 1) % this.graffitiImages.length;
    }
  }

  next() {
    if (this.graffitiImages.length > 0) {
      this.currentIndex = (this.currentIndex + 1) % this.graffitiImages.length;
    }
  }

  prev() {
    if (this.graffitiImages.length > 0) {
      this.currentIndex =
        this.currentIndex > 0
          ? this.currentIndex - 1
          : this.graffitiImages.length - 1;
    }
  }

  goToImage(index: number) {
    this.currentIndex = index;
  }

  isIOS(): boolean {
    // Check if the device is running 
    return [
      'iPad Simulator',
      'iPhone Simulator',
      'iPod Simulator',
      'iPad',
      'iPhone',
      'iPod'
    ].includes(navigator.platform)
    // iPad on iOS 13 detection
    || (navigator.userAgent.includes("Mac") && "ontouchend" in document)
  }

  ngOnDestroy(): void {
    if (isPlatformBrowser(this.platformId) && this.intervalId) {
      clearInterval(this.intervalId);
    }
  }
}
