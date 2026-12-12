import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { IProgramSettings } from '../models/program-settings.model';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ProgramSettingsService {
  resourceUrl: string = '';

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  updateProgramSettings(payload: any) {
    return this.http.put(`${this.resourceUrl}/program-settings`, payload);
  }

  getProgramSettings(programId: number) {
    return this.http.get<IProgramSettings>(`${this.resourceUrl}/program-settings/${programId}`);
  }

  getAllPrograms() {
    return this.http.get<any>(`${this.resourceUrl}/program`);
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
}
