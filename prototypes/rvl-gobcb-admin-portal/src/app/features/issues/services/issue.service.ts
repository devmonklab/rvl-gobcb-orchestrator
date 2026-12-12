import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CommonService } from '../../../shared/services/common.service';

@Injectable({
  providedIn: 'root'
})
export class IssueService {
  resourceUrl: string = '';

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getUserIssueEndpoint();
  }

  getIssueList(status: string, query: any, programId?: number): Observable<any> {
    let params = new HttpParams()
      .set('pageOffset', query.pageOffset || '0')
      .set('pageSize', query.pageSize || '10');

    if (query.search) {
      params = params.set('search', query.search);

      if (query.searchType) {
        params = params.set('searchType', query.searchType);
      }
    }

    if (query.sortBy) {
      params = params.set('sortBy', query.sortBy);
    }

    if (query.sortOrder) {
      params = params.set('sortOrder', query.sortOrder);
    }

    if (status && status !== 'all' && status !== '') {
      params = params.set('status', status);
    }

    if (programId && programId > 0) {
      params = params.set('programId', programId.toString());
    }

    return this.http.get<any>(`${this.resourceUrl}/user-issue`, { params });
  }

  getIssueById(id: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/user-issue/${id}`);
  }

  updateStatus(id: number, payload: any): Observable<any> {
    return this.http.put(`${this.resourceUrl}/user-issue/${id}`, payload);
  }

  createUserIssue(payload: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/user-issue`, payload);
  }

  getUserIssues(userId: string): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/user-issue/user/${userId}`);
  }

  getUserIssueByOrderId(orderId: string): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/user-issue/user-detail/${orderId}`);
  }

  deleteUserIssue(id: number): Observable<any> {
    return this.http.delete(`${this.resourceUrl}/user-issue/${id}`);
  }
}
