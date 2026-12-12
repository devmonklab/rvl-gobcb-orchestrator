import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';

@Injectable({
  providedIn: 'root',
})
export class TicketCheckerService {
  resourceUrl: string = '';
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getTicketCheckerGates(userId: string) {
    return this.http.get(`${this.resourceUrl}/ticket-checker-gate/user/${userId}`);
  }

  updateDownloadStatus(userId :string, gateId : number, status: undefined | boolean) {
    return this.http.put(`${this.resourceUrl}/ticket-checker-gate/update-download-status/${userId}/${gateId }/${status}`, {});
  }
  removeUser(id: number) {
    return this.http.delete(`${this.resourceUrl}/ticket-checker-gate/remove-user/${id}`);
  }
  getTicketCheckers() {
    return this.http.get(`${this.resourceUrl}/ticket-checker`);
  }

  getTicketCheckerById(checkerId: string) {
    return this.http.get(`${this.resourceUrl}/ticket-checker/${checkerId}`);
  }

  addTicketChecker(payload: any) {
    return this.http.post(`${this.resourceUrl}/ticket-checker`, payload, { observe: 'response' });
  }

  setTicketCheckerPassword(userId: string, payload: any) {
    return this.http.post(`${this.resourceUrl}/ticket-checker/set-password?userId=${userId}`, payload, { observe: 'response' });
  }

  enableticketChecker(checkerId: string) {
    return this.http.post(`${this.resourceUrl}/ticket-checker/enable/${checkerId}`, { observe: 'response' });
  }

  disableTicketChecker(checkerId: string) {
    return this.http.post(`${this.resourceUrl}/ticket-checker/disable/${checkerId}`, { observe: 'response' });
  }
  deleteTicketChecker(checkerId: any) {
    return this.http.delete(`${this.resourceUrl}/ticket-checker/${checkerId}`, { observe: 'response' });
  }
  updateTicketChecker(checkerId: string, payload: any) {
    return this.http.put(`${this.resourceUrl}/ticket-checker/${checkerId}`, payload);
  }
}
