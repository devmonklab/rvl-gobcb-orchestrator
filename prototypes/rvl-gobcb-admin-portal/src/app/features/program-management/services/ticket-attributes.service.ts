import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class TicketAttributesService {
  resourceUrl: string;

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  updateTicketAttributes(id: number, payload: any): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-attributes/${id}`, payload);
  }
  getTicketAttributes(id: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/ticket-attributes/program/${id}`);
}
}
