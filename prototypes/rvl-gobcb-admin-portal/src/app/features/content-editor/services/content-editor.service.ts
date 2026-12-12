import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { TicketPricing, FlattenedTicketPricing } from '../models/ticket-pricing';
import { Observable } from 'rxjs';
import { QueryModel } from '../../../shared/models/query.model';
import { CommonService } from '../../../shared/services/common.service';

@Injectable({
  providedIn: 'root'
})
export class ContentEditorService {

  resourceUrl: string = '';

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getTicketPricingList(queryModel?: QueryModel): Observable<{ items: TicketPricing[], totalCount: number }> {
    const queryString = queryModel ? this.commonService.toQueryString(queryModel) : '';
    return this.http.get<{ items: TicketPricing[], totalCount: number }>(
      `${this.resourceUrl}/ticket-pricing?${queryString}`
    );
  }


  createTicketPricing(data: any): Observable<any> {
    return this.http.post<any>(`${this.resourceUrl}/ticket-pricing`, data);
  }

  updateTicketPricing(id: number, data: any): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-pricing/${id}`, data);
  }

  getTicketPricingById(id: number): Observable<TicketPricing> {
    return this.http.get<TicketPricing>(`${this.resourceUrl}/ticket-pricing/${id}`);
  }

  deleteTicketPricing(id: number): Observable<any> {
    return this.http.delete<any>(`${this.resourceUrl}/ticket-pricing/${id}`);
  }

  publishTicketPricing(id: number): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-pricing/publish/${id}`, {});
  }

  unpublishTicketPricing(id: number): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-pricing/unpublish/${id}`, {});
  }

}
