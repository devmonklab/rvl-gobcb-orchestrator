import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class CommonApiService {
  private landingPageBaseUrl: string = `${environment.services.events}/event/api/v1/landing-page-image`;
  constructor(private http: HttpClient) {}

  fetchCommon(): Observable<any[]> {
    return this.http.get<any[]>(`${this.landingPageBaseUrl}/public`);
  }
}
