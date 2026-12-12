import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { HttpClient, HttpParams } from '@angular/common/http';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ReportService {
  resourceUrl: string = '';
  private readonly baseUrl = environment.services.admin;

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getCheckerReport(id: number) {
    return this.http.get<any[]>(`${this.resourceUrl}/ticket-checker-gate/report/${id}`);
  }

  getDuplicateEntry(eventId: number, ticketCheckerGateIds: string[]) {
    return this.http.post<any[]>(`${this.resourceUrl}/ticket-checker-gate/duplicate-tickets/${eventId}`, ticketCheckerGateIds);
  }

  getManualEntry(eventId: number, ticketCheckerGateIds: string[]) {
    return this.http.post<any[]>(`${this.resourceUrl}/ticket-checker-gate/manual-entry-tickets/${eventId}`, ticketCheckerGateIds);
  }

  ticketCheckerGateReportExport(eventId: number) {
    return this.http.get(`${this.resourceUrl}/ticket-checker-gate/export/${eventId}`);
  }

  getRevenueSummaryDetails(programId: number | null) {
    const params = new HttpParams().set('programId', programId?.toString() ?? '');
    return this.http.get(`${this.baseUrl}/booking/api/v1/report/admin/event-revenue-summary`, {params});
  }

  getEventWiseSalesReport(eventId?: number, programId?: number): Observable<any> {
    let params = new HttpParams();
    if (eventId) {
      params = params.set('id', eventId.toString());
    }
    if (programId) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get(`${this.baseUrl}/booking/api/v1/report/admin/event-sales-details`, { params });
  }

  getDayWiseRevenueReport(startDate: string, endDate: string, eventId: number | null, programId?: number): Observable<any> {
    let params = new HttpParams()
      .set('startDate', startDate)
      .set('endDate', endDate);
    if (eventId) {
      params = params.set('eventId', eventId.toString());
    }
    if (programId) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any[]>(`${this.baseUrl}/booking/api/v1/report/admin/revenue-report-list`, { params });
  }

  getEventRevenueDetails(eventId: number | null, programId?: number) {
    let params = new HttpParams().set('id', eventId?.toString() ?? '');
    if (programId) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get(`${this.baseUrl}/booking/api/v1/report/admin/event-revenue-sales-details`, { params });
  }

  getSalesSummaryDetails(programId: number | null) {
    const params = new HttpParams().set('programId', programId?.toString() ?? '');
    return this.http.get(`${this.baseUrl}/booking/api/v1/report/admin/event-sales-summary`, {params});
  }

  getPaymentDiscrepancyDetails(programId: number | null, eventId?: number): Observable<any> {
    const queryParams: any = {};
    if (programId != null) queryParams.programId = programId;
    if (eventId != null) queryParams.eventId = eventId;
    const queryString = this.commonService.toQueryString(queryParams);
    return this.http.get(`${this.baseUrl}/booking/api/v1/report/admin/payment-discrepancy${queryString ? '?' + queryString : ''}`);
  }


  fetchDuplicateEntryList(id: number) {
    const params = new HttpParams().set('eventId', id);
    return this.http.get(`${this.baseUrl}/admin/api/v1/ticket-checker-gate/reports/duplicate-entries`, { params });
  }

  fetchDuplicateEntryDetails(id: number, ticketCheckerGateId?: string | null) {
    let params = new HttpParams().set('eventId', id);

    if (ticketCheckerGateId) {
      params = params.set('ticketCheckerGateId', ticketCheckerGateId?.trim());
    }
    return this.http.get(`${this.baseUrl}/admin/api/v1/ticket-checker-gate/reports/duplicate-entries/details`, { params });
  }
}
