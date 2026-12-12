import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient } from '@angular/common/http';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';
import { Observable } from 'rxjs';
import { IVenueDetails } from '../models/venue-details.model';
import { VenueSyncStatusResponse } from '../../../shared/models/venue-sync-status.model';

@Injectable({
  providedIn: 'root'
})
export class VenueManagementService {
 resourceUrl: string;
  private readonly bookingUrl = environment.services.booking;
  private readonly ticketingUrl = environment.services.ticketing;

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getVenues(pageOffset: number = 0, pageSize: number = 100): Observable<any> {
    const url = `${this.resourceUrl}/venues?pageOffset=${pageOffset}&pageSize=${pageSize}`;
    return this.http.get<any>(url);
  }
  getVenueById(venueId: number): Observable<IVenueDetails> {
    const url = `${this.resourceUrl}/venues/venue?venueId=${venueId}`;
    return this.http.get<IVenueDetails>(url);
  }

  createVenue(venueData: any): Observable<IVenueDetails> {
    const url = `${this.resourceUrl}/venues`;
    return this.http.post<any>(url, venueData);
  }

  updateVenue(venueId: number, formData: FormData): Observable<any> {
    const url = `${this.resourceUrl}/venues/venue/${venueId}`;
    return this.http.put<any>(url, formData);
  }

  createVenueLayout(venueLayoutData: any): Observable<any> {
    const url = `${this.resourceUrl}/venues/venueLayout`;
    return this.http.post<any>(url, venueLayoutData);
  }

  updateVenueLayout(venueId: number, venueLayoutData: any): Observable<any> {
    const url = `${this.resourceUrl}/venues/venueLayout/${venueId}`;
    return this.http.put<any>(url, venueLayoutData);
  }
  loadVenueLayout(venueId: number): Observable<any> {
    const url = `${this.resourceUrl}/venues/venue?venueId=${venueId}`;
    return this.http.get<any>(url);
  }

  getEntryGates(blockLevelId: number): Observable<any> {
    const url = `${this.resourceUrl}/venues/entry-gate?blockLevelId=${blockLevelId}`;
    return this.http.get<any>(url);
  }
  getMiniGates(blockLevelId: number): Observable<any> {
    const url = `${this.resourceUrl}/venues/mini-gate?blockLevelId=${blockLevelId}`;
    return this.http.get<any>(url);
  }
  createGate(gateType: 'entry' | 'mini', gateData: any): Observable<any> {
    const apiEndpoint = gateType === 'entry' ? `${this.resourceUrl}/venues/entry-gate` : `${this.resourceUrl}/venues/mini-gate`;
    return this.http.post(apiEndpoint, gateData);
  }

  getVenueSyncStatus(programId: number, venueId: number): Observable<VenueSyncStatusResponse> {
    const url = `${this.resourceUrl}/programVenueDetails/sync-status/${programId}/${venueId}`;
    return this.http.get<VenueSyncStatusResponse>(url);
  }

  checkVenueHasRunningEvents(venueId: number): Observable<boolean> {
    const url = `${this.resourceUrl}/venues/has-running-events/${venueId}`;
    return this.http.get<boolean>(url);
  }
}
