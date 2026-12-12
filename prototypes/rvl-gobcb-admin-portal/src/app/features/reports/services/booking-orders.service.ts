import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BookingOrdersService {

  resourceUrl: string;
  bookingUrl: string = environment.services.booking;
  constructor(
    private readonly http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,

  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getDataBySearch(search: string) {
    const params = new HttpParams()
      .set('search', search);
    return this.http.get<any[]>(`${this.resourceUrl}/events/search?${params}`);
  }

  getData(eventId: string, page: number = 0, status: string = '', orderNumber: string = '', sortOrder: number = 1) {
    const params = new HttpParams()
      .set('page', page)
      .set('status', status == 'All' ? '': status)
      .set('orderNumber', orderNumber)
      .set('sortOrder', sortOrder == 1 ? 'Ascending' : 'Descending' );

    return this.http.get<any[]>(`${this.bookingUrl}/booking/api/v1/user-booking-order/admin/list/${eventId}?${params}`);
  }

  getDataByBookingId(bookId: string) {
    return this.http.get<any[]>(`${this.bookingUrl}/booking/api/v1/user-booking-order/admin/${bookId}`);
  }

  getBookingMetrics(eventId: number) {
    const params = new HttpParams()
      .set('eventId', eventId);
    return this.http.get<any[]>(`${this.bookingUrl}/booking/api/v1/report/admin/booking-metrics`, {params});
  }

  exportBookingOrderReport(eventId: number, programId?: number) {
    let params = new HttpParams();

    if (eventId !== null) {
      params = params.set('eventId', eventId.toString());
    }
    if (programId) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any[]>(`${this.bookingUrl}/booking/api/v1/report/admin/export-booking-orders`, { params });
  }
}
