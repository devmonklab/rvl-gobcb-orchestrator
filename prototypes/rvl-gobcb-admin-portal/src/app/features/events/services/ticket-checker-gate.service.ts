import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import { IEventDetails } from '../models/event-details.model';

@Injectable({
  providedIn: 'root',
})
export class TicketCheckerGateService {
  resourceUrl: string;
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }
  searchTicketChecker(name: string): Observable<any> {
    return this.http.get<any[]>(`${this.resourceUrl}/ticket-checker/search?name=${name}`);
  }
searchTicketCheckerByUserIds(userIds: string): Observable<any> {
//  const encodedPhone = encodeURIComponent(phone);
  return this.http.get<any[]>(`${this.resourceUrl}/ticket-checker/search-by-userid?sub=${userIds}`);
}

  getAllGates(eventId: number): Observable<any> {
    return this.http.get<any[]>(`${this.resourceUrl}/ticket-checker-gate/${eventId}`);
  }
  assignTicketCheckerGate(payload: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/ticket-checker-gate`, payload);
  }
  fourceAssignTicketCheckerGate(data: any): Observable<any> {
    //console.log('EnableAll for all gates:', JSON.stringify(data, null, 2));
    //return of({ success: true});
    return this.http.post(`${this.resourceUrl}/ticket-checker-gate/force-assign`, data);
  }
  fourceUnassignTicketCheckerGate(data: any): Observable<any> {
    //console.log('DisableAll for all gates:', JSON.stringify(data, null, 2));
    //return of({ success: true});
    return this.http.post(`${this.resourceUrl}/ticket-checker-gate/force-unassign`, data);
  }
}
