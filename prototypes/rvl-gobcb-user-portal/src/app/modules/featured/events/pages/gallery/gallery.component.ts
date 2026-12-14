import { Component, inject, OnInit } from '@angular/core';
import { Gallery } from '@modules/core/models/gallery';
import { CommonState } from '@modules/core/modules/common/store/common.reducer';
import { selectLandingPageImages } from '@modules/core/modules/common/store/common.selectors';
import { ImageApiService } from '@modules/core/services/api/image-api.service';
import { Store } from '@ngrx/store';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Component({
  selector: 'app-gallery',
  templateUrl: './gallery.component.html',
  styleUrls: ['./gallery.component.scss'],
  standalone: false,
})

export class GalleryComponent implements OnInit {

  galleries$: Observable<Gallery[]>;

  private readonly store = inject(Store<CommonState>);

  ngOnInit(): void {
    this.galleries$ = this.store.select(selectLandingPageImages).pipe(
      map((images: any[]) => {
        const galleryImages = images
          .filter((img) => img.type.startsWith('Gallery_Page_Segment'))
          .sort((a, b) => a.displayOrder - b.displayOrder);

        const grouped: { [key: string]: { title: string; images: any[] } } = {};

        for (const img of galleryImages) {
          if (!grouped[img.type]) {
            grouped[img.type] = {
              title: img.title || this.mapTypeToTitle(img.type),
              images: [],
            };
          }
          grouped[img.type].images.push(img);
        }

        return Object.keys(grouped)
          .sort((a, b) => {
            const segmentA = parseInt(a.split('_').pop() || '0');
            const segmentB = parseInt(b.split('_').pop() || '0');
            return segmentA - segmentB;
          })
          .map(type => ({
          title: grouped[type].title,
          imageUrls: this.reorderSegmentImages(grouped[type].images)
          }));
      })
    );
  }

  private reorderSegmentImages(images: any[]): string[] {

    if (images.length === 6) {
      return [
        images[0].imageUrl,
        images[3].imageUrl,
        images[1].imageUrl,
        images[4].imageUrl,
        images[2].imageUrl,
        images[5].imageUrl
      ];
    }

    if (images.length === 4) {
      return [
        images[0]?.imageUrl,
        images[2]?.imageUrl,
        images[1]?.imageUrl,
        images[3]?.imageUrl,
      ].filter(Boolean) as string[];
    }

    return images.map(img => img.imageUrl);
  }

  private mapTypeToTitle(type: string): string {
    return type.replace(/_/g, ' ');
  }

  getImageGroups(imageUrls: string[]): string[][] {
    const groups: string[][] = [];
    for (let i = 0; i < imageUrls.length; i += 2) {
      groups.push([imageUrls[i], imageUrls[i + 1]]);
    }
    return groups;
  }
}