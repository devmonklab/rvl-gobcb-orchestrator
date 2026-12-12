import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ApplicationConfigService } from '../../../core/application-config.service';
import { CommonService } from '../../../shared/services/common.service';

@Injectable({
  providedIn: 'root'
})
export class PromoManagementService {

  resourceUrl: string = '';
  constructor(
    protected http: HttpClient,
    private readonly applicationConfigService: ApplicationConfigService,
    private readonly commonService: CommonService
  ) {
    this.resourceUrl = this.applicationConfigService.getEndpointFor();
  }

  getPrograms(): Observable<any> {
    return this.http.get(`${this.resourceUrl}/program`);
  }

  getEvents(programId: string): Observable<any> {
    return this.http.get(`${this.resourceUrl}/events/list?programId=${programId}`);
  }

  getEventByProgramId(programId: string): Observable<any> {
    return this.http.get(`${this.resourceUrl}/events/program/${programId}/events`);
  }

  getEventByProgramIdWithTime(programId: string, startDateUTC?: string, endDateUTC?: string): Observable<any> {
    const params: any = {};
    if (startDateUTC) params.startDate = startDateUTC;
    if (endDateUTC) params.endDate = endDateUTC;
    return this.http.get(
      `${this.resourceUrl}/events/program/${programId}/events`,
      { params }
    );
  }

  getGalleries(eventIds: number[]): Observable<any> {
    return this.http.post(`${this.resourceUrl}/eventsVenueDetails/galleries/by-event-ids`, eventIds);
  }

  createPromo(promoData: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/promo-codes`, promoData);
  }

  getPromoCodes(query: any): Observable<any> {
    const options: any = this.commonService.toQueryString(query);
    return this.http.get<any>(`${this.resourceUrl}/promo-codes?${options}`);
  }

  getPromoById(promoCodeId: string): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/promo-codes/${promoCodeId}`)
  }

  updatePromo(promoId: string, promoData: any): Observable<any> {
    return this.http.put(`${this.resourceUrl}/promo-codes/${promoId}`, promoData);
  }

  deletePromoCodeById(promoCodeId: string): Observable<any> {
    return this.http.delete(`${this.resourceUrl}/promo-codes/${promoCodeId}`);
  }

  checkExistingPromos(eventIds: number[]): Observable<{ success: boolean, message: string }> {
    const params = eventIds.map(id => `eventIds=${id}`).join('&');
    return this.http.get<{ success: boolean, message: string }>(`${this.resourceUrl}/promo-codes/exists?${params}`);
  }

  /* Discounts */

  createDiscount(discountData: any): Observable<any> {
    return this.http.post(`${this.resourceUrl}/discount`, discountData);
  }

  getDiscounts(query: any): Observable<any> {
    const options: any = this.commonService.toQueryString(query);
    return this.http.get<any[]>(`${this.resourceUrl}/discount?${options}`);
}

  getDiscountById(discountId: string): Observable<any> {
    return this.http.get<any>(`${this.resourceUrl}/discount/${discountId}`)
  }

  updateDiscount(discountId: string, discountData: any): Observable<any> {
    return this.http.put(`${this.resourceUrl}/discount/${discountId}`, discountData);
  }

  checkExistingDiscounts(eventIds: number[]): Observable<{ success: boolean, message: string }> {
    const params = eventIds.map(id => `eventIds=${id}`).join('&');
    return this.http.get<{ success: boolean, message: string }>(`${this.resourceUrl}/discount/exists?${params}`);
  }

  deleteDiscountById(discountId: string): Observable<any> {
    return this.http.delete(`${this.resourceUrl}/discount/${discountId}`);
  }
}
