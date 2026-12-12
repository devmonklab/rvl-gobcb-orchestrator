import {HttpClient} from '@angular/common/http';
import { Injectable } from '@angular/core';
import {ApplicationConfigService} from '../../../core/application-config.service';
import {CommonService} from '../../../shared/services/common.service';
import { Observable } from 'rxjs';


@Injectable({
  providedIn: 'root'
})
export class ProgramVenuesDetailsService {
resourceUrl: string;
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  generateProgramVenuesDetails(programId: number, venueId: number): Observable<any> {
    return this.http.post(`${this.resourceUrl}/programVenueDetails/${programId}/${venueId}`, null);
  }
  getGalleryData(programId: number, venueId: number): Observable<any> {
    return this.http.get<any[]>(`${this.resourceUrl}/programVenueDetails/${programId}/${venueId}`, { observe: 'response' });
  }
  updateProgramVenueDetails(id: number, payload: any): Observable<any> {
    return this.http.put(`${this.resourceUrl}/programVenueDetails/update/${id}`, payload);
  }

  getProgramVenueDetailsByProgramId(programId: number) {
    return this.http.get<any[]>(`${this.resourceUrl}/programVenueDetails/venue-details/${programId}`);
  }
}
