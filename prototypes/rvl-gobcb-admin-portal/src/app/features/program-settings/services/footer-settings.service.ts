import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';

@Injectable({
  providedIn: 'root'
})
export class FooterSettingsService {
  resourceUrl: string = '';

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getSocialUrls() {
    return this.http.get(`${this.resourceUrl}/social-media-settings`);
  }

  updateSocialUrls(data: any) {
    return this.http.put(`${this.resourceUrl}/social-media-settings`, data);
  }
}
