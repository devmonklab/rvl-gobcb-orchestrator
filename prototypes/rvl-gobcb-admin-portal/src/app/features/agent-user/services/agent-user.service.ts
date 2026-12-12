import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';

@Injectable({
  providedIn: 'root'
})
export class AgentUserService {

  resourceUrl: string = '';
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  setAgentUserPassword(userId: string, payload: any) {
    return this.http.post(`${this.resourceUrl}/agent-users/set-password?userId=${userId}`, payload);
  }

  addAgentUser(payload: any) {
    return this.http.post(`${this.resourceUrl}/agent-users`, payload, { observe: 'response' });
  }

  fetchAgentUsers() {
    return this.http.get(`${this.resourceUrl}/agent-users`);
  }

  enableAgentUser(userId: string) {
    return this.http.post(`${this.resourceUrl}/agent-users/enable/${userId}`, { observe: 'response' });
  }

  disableAgentUser(userId: string) {
    return this.http.post(`${this.resourceUrl}/agent-users/disable/${userId}`, { observe: 'response' });
  }
}
