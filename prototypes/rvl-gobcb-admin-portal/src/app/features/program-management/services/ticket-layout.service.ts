import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';
import { environment } from '../../../../environments/environment';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class TicketLayoutService {

  resourceUrl: string;
  private uploadedFiles: { [key: string]: File | null } = {};
  private readonly bookingUrl = environment.services.booking;
  private readonly ticketingUrl = environment.services.ticketing;

  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }


  getProgram() : Observable<any> {
     return this.http.get<any>(`${this.resourceUrl}/program`)
  }

  getProgramVenuesByProgramId(programId: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/programVenue/${programId}`);
  }

  getVenuesByProgramId(programId: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/venues/${programId}`);
  }

  getTicketLayoutByVenue(programId: number, venueId: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/ticket-layout/venue/${programId}/${venueId}`);
  }

  getGalleriesByProgramAndVenueId(programId: number, venueId: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/programVenueDetails/venue-galleries/${programId}/${venueId}`);
  }
  getTicketLayouts(pageOffset: number = 0, pageSize: number = 100): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/ticket-layout?pageOffset=${pageOffset}&pageSize=${pageSize}`);
  }

  createTicketLayout(data: any): Observable<any> {
    return this.http.post<any>(`${this.resourceUrl}/ticket-layout`, data);
  }
  getTicketLayoutById(layoutId: number): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/ticket-layout/${layoutId}`);
  }

  updateTicketLayout(layoutId: number, layoutData: any): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-layout/${layoutId}`, layoutData);
  }

  uploadFile(layoutId: number, ticketLayoutType: number, formData: FormData): Observable<any> {
    let endpoint: string;

    if (ticketLayoutType === 6) {
      endpoint = `${this.resourceUrl}/ticket-layout/upload/back-page/${layoutId}`;
    } else {
      endpoint = `${this.resourceUrl}/ticket-layout/upload/${layoutId}?ticketLayoutType=${ticketLayoutType}`;
    }

    return this.http.post<any>(
      endpoint,
      formData,
      {
        headers: {
          'Accept': 'application/json',
        }
      }
    );
  }

  deleteFile(layoutId: number, ticketLayoutType: number): Observable<any> {
    let endpoint: string;

    if(ticketLayoutType === 6) {
      endpoint = `${this.resourceUrl}/ticket-layout/delete-pdf/back-page/${layoutId}`;
    }
    else
    {
      endpoint = `${this.resourceUrl}/ticket-layout/delete-pdf/${layoutId}?ticketLayoutType=${ticketLayoutType}`;
    }

    return this.http.delete(endpoint);
  }

  deleteTicketLayout(layoutId: number): Observable<any> {
    return this.http.delete<any>(`${this.resourceUrl}/ticket-layout/${layoutId}`);
  }

  duplicateTicketLayout(layoutId: number): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-layout/duplicate/${layoutId}`, {});
  }

  publishTicketLayout(layoutId: number): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-layout/publish/${layoutId}`, {});
  }

  unpublishTicketLayout(layoutId: number): Observable<any> {
    return this.http.put<any>(`${this.resourceUrl}/ticket-layout/unpublish/${layoutId}`, {});
  }

}
