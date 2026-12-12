import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { Observable } from 'rxjs';
import { CommonService } from '../../../shared/services/common.service';

@Injectable({
  providedIn: 'root'
})
export class ReconciliationService {

  resourceUrl: string;
  bookingUrl: string = environment.services.booking;
  constructor(
    private readonly http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService

  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getIssueList(path: string, query: any): Observable<any> {
    const options: any = this.commonService.toQueryString(query);
    path = String.fromCharCode(path.charCodeAt(0) - 32) + path.slice(1);
    const params = new HttpParams()
      .set('status', path);
    return this.http.get<any[]>(`${this.resourceUrl}/user-issue?${params}&${options}`);
  }
  
  getIssueById(id:number){
    return this.http.get<any[]>(`${this.resourceUrl}/user-issue/${id}`);
  }

  getReconciliationDetails(searchType: string, searchText: string, programId?: number) {
    let url = `${this.bookingUrl}/booking/api/v1/user-booking-order/admin/reconciliation/${searchType}/${searchText}`;
    if (programId) {
      url += `?programId=${programId}`;
    }
    return this.http.get<any[]>(url);
  }
  
}
