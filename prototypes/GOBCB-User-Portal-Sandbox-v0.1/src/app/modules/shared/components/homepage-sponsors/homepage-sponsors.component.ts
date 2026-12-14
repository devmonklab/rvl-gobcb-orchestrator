import { Component, inject, OnInit } from '@angular/core';
import { ImageTypeEnum } from '@modules/core/enums/Enums';
import { Banner } from '@modules/core/models/banner';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { ImageApiService } from '@modules/core/services/api/image-api.service';
import { Store } from '@ngrx/store';
import { map, Observable, Subscription } from 'rxjs';

@Component({
  selector: 'app-homepage-sponsors',
  templateUrl: './homepage-sponsors.component.html',
  styleUrls: ['./homepage-sponsors.component.scss'],
  standalone: false,
})
export class HomepageSponsorsComponent implements OnInit {
  sponsors$: Observable<Banner[]>;
  banners: Banner[];
  hoveredImage: string | null = null;
  defaultImage = 'assets/icons/logo.svg';
  private imageSubscription: Subscription | undefined;
  private readonly imageApiService: ImageApiService = inject(ImageApiService);
  private readonly store = inject(Store);
  visible: boolean = false;

  ngOnInit() {
    const maxSlots = 6;

    this.sponsors$ = this.store.select(selectLandingPageImages).pipe(
      map((images: Banner[]) => {
        const filtered = images
          .filter((img) => img.type === 'Sponsors')
          .sort((a, b) => a.displayOrder - b.displayOrder);

        const filledSponsors = [
          ...filtered.slice(0, maxSlots),
          ...Array(Math.max(0, maxSlots - filtered.length)).fill({
            imageUrl: this.defaultImage,
            thumbnailUrl: this.defaultImage,
          }),
        ];

        return filledSponsors;
      })
    );
  }

  onHover(banner: Banner): void {
    // Set hovered image or fallback to default image
    this.hoveredImage = banner.imageUrl || this.defaultImage;
  }

  onHoverLeave(): void {
    // Reset to default main image
    this.hoveredImage = null;
  }

  ngOnDestroy(): void {
    if (this.imageSubscription) {
      this.imageSubscription.unsubscribe();
    }
  }
}
