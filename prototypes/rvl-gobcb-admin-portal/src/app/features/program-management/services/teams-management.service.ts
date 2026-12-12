import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import {IProgramTeamDetails} from '../models/program-teams.model';
//import { IEventDetails } from '../models/event-details.model';

@Injectable({
  providedIn: 'root'
})
export class TeamsManagementService {
  resourceUrl: string;
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  createTeam(payload: FormData): Observable<any> {
    return this.http.post(`${this.resourceUrl}/teams`, payload);
  }

  updateTeam(teamId: number, payload: FormData): Observable<any> {
    return this.http.put(`${this.resourceUrl}/teams/${teamId}`, payload);
  }
  getAllTeams(query: any): Observable<any> {
    const options: any = this.commonService.toQueryString(query);
    return this.http.get<any[]>(`${this.resourceUrl}/teams?${options}`);
  }
  getAllTeamsByProgramId(programId: number): Observable<IProgramTeamDetails> {
    return this.http.get<any>(`${this.resourceUrl}/teams/program/${programId}`);
  }
  deleteTeams(id: number): Observable<any> {
    return this.http.delete<any>(`${this.resourceUrl}/teams/${id}`);
  }
  getTeamsById(id: any): Observable<IProgramTeamDetails> {
    return this.http.get<any>(`${this.resourceUrl}/teams/${id}`);
  }
  getAllEventsByProgramId(programId: number): Observable<any> {
    return this.http.get<any[]>(`${this.resourceUrl}/events/programs/${programId}/events/no-end-date-check`);
  }
  toggleTeamStatus(teamId: number): Observable<any> {
    return this.http.put(`${this.resourceUrl}/teams/toggle-status/${teamId}`, null);
  }
}
