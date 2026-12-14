import { HttpClient } from '@angular/common/http';
import { environment } from 'environments/environment';
import { inject, Injectable } from '@angular/core';
import { HeaderFooterData, SocialMediaSettings } from '@modules/core/models/header-footer-data';
import { Observable, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class FooterApiService {
  private readonly baseUrl = `${environment.services.events}/admin/api/v1`;
  private readonly httpClient: HttpClient = inject(HttpClient);

  getSocialMediaUrls(): Observable<HeaderFooterData | null> {
    const url = `${environment.services.events}/event/api/v1/header-footer`;  
    return this.httpClient.get<HeaderFooterData[]>(url).pipe(
      map(response => response?.[0] || null),
      catchError(error => {
        return of(null);
      })
    );
  }
  
  getSocialMediaUrlsOnly(): Observable<SocialMediaSettings | null> {
    return this.getSocialMediaUrls().pipe(
      map(data => data ? {
        facebookUrl: data.facebookUrl,
        instagramUrl: data.instagramUrl,
        linkedInUrl: data.linkedInUrl,
        twitterUrl: data.twitterUrl,
      } : null)
    );
  }
}
