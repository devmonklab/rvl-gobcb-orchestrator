import { Injectable } from '@angular/core';
import { environment } from '../../../../environments/environment';
import { HttpClient, HttpParams } from '@angular/common/http';

@Injectable({
  providedIn: 'root',
})
export class DashboardService {
  private adminUrl = environment.services.admin;
  private bookingUrl = environment.services.booking;
  constructor(protected http: HttpClient) { }

  getEventTileData(programId?: number) {
    let params = new HttpParams();
    if (programId !== undefined && programId !== null) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any>(`${this.adminUrl}/admin/api/v1/dashboard/get-tile-data`, { params });
  }
  getEventByCategoryData() {
    return this.http.get<any>(`${this.adminUrl}/admin/api/v1/dashboard/get-event-by-category`);
  }
  getBookingTileData(programId?: number) {
    let params = new HttpParams();
    if (programId !== undefined && programId !== null) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any>(`${this.bookingUrl}/booking/api/v1/dashboard/get-ticket-sales-summary`, { params });
  }

  getUpcomingEventSaleCapacityData(programId?: number) {
    let params = new HttpParams();
    if (programId !== undefined && programId !== null) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any>(`${this.bookingUrl}/booking/api/v1/dashboard/get-upcomming-seven-events`, { params });
  }

  getLastWeekSeatsSaleAmountData(programId?: number) {
    let params = new HttpParams();
    if (programId !== undefined && programId !== null) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any>(`${this.bookingUrl}/booking/api/v1/dashboard/get-last-week-seats-sale-amount`, { params });
  }
  getLastMonthSeatsSaleAmountData(programId?: number) {
    let params = new HttpParams();
    if (programId !== undefined && programId !== null) {
      params = params.set('programId', programId.toString());
    }
    return this.http.get<any>(`${this.bookingUrl}/booking/api/v1/dashboard/get-last-Month-seats-sale-amount`, { params });
  }

  downloadPDF() {
    return this.http.get('https://download.admin.dev.ticket-bangla.com/BP23101EAF6C.pdf', {
      withCredentials: true
    }).subscribe(response => {
      // console.log(response);
    });
  }
}
