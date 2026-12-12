import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class MediaConfigurationService {
  resourceUrl: string = '';
  
    constructor(
      protected http: HttpClient,
      private readonly applicationConfigService: ApplicationConfigService
    ) {
      this.resourceUrl = this.applicationConfigService.getEndpointFor();
    }
    createLandingPageImage(payload: FormData): Observable<any> {
      return this.http.post(`${this.resourceUrl}/landing-page-image`, payload);
    }
  
    updateLandingPageImage(pageId: number, payload: FormData): Observable<any> {
      return this.http.put(`${this.resourceUrl}/landing-page-image/${pageId}`, payload);
    }
  
    getLandingPageById(id: any): Observable<any> {
      return this.http.get<any>(`${this.resourceUrl}/landing-page-image/${id}`);
    }

    getLandingPageList(): Observable<any> {
      return this.http.get<any>(`${this.resourceUrl}/landing-page-image`);
    }

    deletePage(id: number): Observable<any> {
      return this.http.delete<any>(`${this.resourceUrl}/landing-page-image/${id}`);
    }

    publishBanner(id: number): Observable<any> {
      return this.http.put(`${this.resourceUrl}/landing-page-image/publish/${id}`, {});
    }

    duplicateBanner(id: number): Observable<any> {
      return this.http.put(`${this.resourceUrl}/landing-page-image/duplicate/${id}`, {});
    } 

    updateBannerDisplayOrder(type: string, displayOrder1: number, displayOrder2: number): Observable<any> {
      return this.http.put(`${this.resourceUrl}/landing-page-image/display-order/${type}/${displayOrder1}/${displayOrder2}`, {});
    }

    getHeaderFooter(): Observable<any> {
      return this.http.get<any>(`${this.resourceUrl}/header-footer`);
    }

    updateHeaderFooter(data: FormData): Observable<any> {
      return this.http.put(`${this.resourceUrl}/header-footer`, data);
    }
    
    addGalleryPageImages(formData: FormData): Observable<any> {
      return this.http.post(`${this.resourceUrl}/landing-page-image/add-gallery-image`, formData);
    }
}
