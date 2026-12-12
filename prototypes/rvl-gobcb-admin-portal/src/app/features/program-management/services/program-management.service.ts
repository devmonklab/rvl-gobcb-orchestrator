import {HttpClient} from '@angular/common/http';
import { Injectable } from '@angular/core';
import {ApplicationConfigService} from '../../../core/application-config.service';
import {CommonService} from '../../../shared/services/common.service';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ProgramManagementService {
  resourceUrl: string;
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getProgramById(id: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/program/${id}`);
  }

  getVenusByProgramId(id: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/venues/${id}`);
  }
  createProgram(payload: FormData): Observable<any> {
    return this.http.post(`${this.resourceUrl}/program`, payload);
  }
  updateProgram(id: number, payload: FormData): Observable<any> {
    return this.http.put(`${this.resourceUrl}/program/${id}`, payload);
  }
  addProgramVenue(payload: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/programVenue`, payload);
  }
  getEventsByProgramId(id: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/events/program/${id}/events`);
  }
}
