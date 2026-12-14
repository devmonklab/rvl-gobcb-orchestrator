import { inject, Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { catchError, map, Observable, of, shareReplay } from 'rxjs';
import { HttpClient } from '@angular/common/http';
import { Banner } from '@modules/core/models/banner';
import { Gallery } from '@modules/core/models/gallery';

@Injectable({
  providedIn: 'root',
})
export class ImageApiService {
  private bannerImagesCache$: Observable<Banner[]> | null = null;
  private readonly baseUrl = `${environment.services.events}/admin/api/v1`;
  private readonly httpClient: HttpClient = inject(HttpClient);

  getAllBannerImages(): Observable<Banner[]> {
    if (!this.bannerImagesCache$) {
      this.bannerImagesCache$ = this.httpClient
        .get<Banner[]>(`${this.baseUrl}/landing-page-image/public`)
        .pipe(
          map((banners: Banner[]) => 
            banners.sort((a, b) => a.displayOrder - b.displayOrder) // Sort by `displayOrder` property
          ),
          shareReplay(1), // Cache the response and share it
          catchError((error) => {
            this.bannerImagesCache$ = null; // Reset the cache on error
            return of([]); // Return an empty array on error
          })
        );
    }
    return this.bannerImagesCache$;
  }

  galleryImages(): Observable<Gallery[]> {
    return this.httpClient.get<Gallery[]>(`${this.baseUrl}/gallery`);
  }
}
