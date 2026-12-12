import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';

@Injectable({
  providedIn: 'root'
})

export class UserService {
  resourceUrl: string = '';
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  addUser(payload: any) {
    return this.http.post(`${this.resourceUrl}/admin-users`, payload, { observe: 'response' })
  }

  getUsers() {
    return this.http.get(`${this.resourceUrl}/admin-users`);
  }

  getByUserId(userId: string) {
    return this.http.get(`${this.resourceUrl}/admin-users/${userId}`);
  }

  updateUser(userId: string, payload: any) {
    return this.http.put(`${this.resourceUrl}/admin-users/${userId}`, payload);
  }

  deleteUser(userId: string) {
    return this.http.delete(`${this.resourceUrl}/admin-users/${userId}`, { observe: 'response' });
  }

  disableUser(userId: string) {
    return this.http.post(`${this.resourceUrl}/admin-users/disable/${userId}`, { observe: 'response' });
  }

  enableUser(userId: string) {
    return this.http.post(`${this.resourceUrl}/admin-users/enable/${userId}`, { observe: 'response' });
  }

  setUserPassword(userId: string, payload: any) {
    return this.http.post(`${this.resourceUrl}/admin-users/set-password?userId=${userId}`, payload, { observe: 'response' });
  }
}
