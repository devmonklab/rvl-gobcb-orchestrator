import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { IEventSettings } from '../models/event-settings.model';

@Injectable({
  providedIn: 'root'
})
export class EventSettingsService {
  resourceUrl: string = '';

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  updateEventSettings(eventId: number, payload: any) {
    return this.http.put(`${this.resourceUrl}/event-settings/${eventId}`, payload);
  }

  getEventSettings(eventId: number) {
    return this.http.get<IEventSettings>(`${this.resourceUrl}/event-settings/${eventId}`);
  }
}
