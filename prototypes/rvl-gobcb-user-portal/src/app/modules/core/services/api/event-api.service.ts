import { inject, Injectable } from '@angular/core';
import { environment } from 'environments/environment';
import { Observable } from 'rxjs';
import { HttpClient, HttpParams } from '@angular/common/http';
import {
  EventDetails,
  HomeEvent,
} from '../../../featured/events/models/home-event';
import { VenueDetails } from '../../../featured/tickets/models/venue-details';
import { GeneralNotice } from '@modules/featured/events/models/general-notice';
import { Program } from '@modules/featured/tickets/models/program.model';
import { ProgramPricing, TicketPricingProgram } from '@modules/core/interfaces/Ticket-Pricing/ticket-pricing';

@Injectable({
  providedIn: 'root',
})
export class EventApiService {
  private readonly eventsBaseUrl = `${environment.services.events}/event/api/v1/events`;

  private readonly generalNoticeBaseUrl = `${environment.services.events}/admin/api/v1/general-notice`;
  private readonly ticketPricingBaseUrl = `${environment.services.events}/event/api/v1/ticket-pricing`;
  private readonly httpClient: HttpClient = inject(HttpClient);

  // getAllEvents(): Observable<HomeEvent[]> {
  //   return this.httpClient.get<HomeEvent[]>(`${this.eventsBaseUrl}/list`);
  // }

  getAllEvents(params?: { programId?: string }): Observable<HomeEvent[]> {
    const url = `${this.eventsBaseUrl}/list`;
    let httpParams = new HttpParams();

    if (params?.programId) {
      httpParams = httpParams.set('programId', params.programId);
    }
    return this.httpClient.get<HomeEvent[]>(url, { params: httpParams });
  }

  getHomeEvents(numberOfEvents: number): Observable<HomeEvent[]> {
    return this.httpClient.get<HomeEvent[]>(
      `${this.eventsBaseUrl}/list?numberOfEvents=${numberOfEvents}`
    );
  }

  getEventById(id: string): Observable<EventDetails> {
    return this.httpClient.get<EventDetails>(`${this.eventsBaseUrl}/${id}`);
  }

  getVenueDetailsByEventId(id: string): Observable<VenueDetails> {
    return this.httpClient.get<VenueDetails>(
      `${this.eventsBaseUrl}/venue-details/${id}`
    );
  }

  getAllGeneralNotices(): Observable<GeneralNotice[]> {
    return this.httpClient.get<GeneralNotice[]>(
      `${this.generalNoticeBaseUrl}/public`
    );
  }

  getAllPrograms(): Observable<Program[]> {
    return this.httpClient.get<Program[]>(
      `${this.eventsBaseUrl}/programs`
    );
  }

  getTicketPricingList(): Observable<TicketPricingProgram[]> {
    return this.httpClient.get<TicketPricingProgram[]>(
      `${this.ticketPricingBaseUrl}/list`
    );
  }

  getProgramPricing(): Observable<ProgramPricing[]> {
    return this.httpClient.get<ProgramPricing[]>(
      `${this.ticketPricingBaseUrl}/program-pricing`
    );
  }

}
